from __future__ import annotations

from collections import Counter
from dataclasses import dataclass, field
from datetime import date, datetime, time, timezone
from io import BytesIO
from os import PathLike, fspath
from typing import Any, BinaryIO, Mapping

import pandas as pd

from .models import CoreIssue as Issue
from .clearance import CLEARANCE_RANK
from .columns import WORKBOOK_COLUMN_MAP, canonicalize_records, is_missing


_OPTIONAL_CANONICAL_FIELDS = {"manager_id", "reverses_id"}
_DECISION_TYPES = {"Budget revision", "Reschedule", "Cancel", "Suspend", "Scope change", "Reverse", "Other"}
_DECISION_STATUSES = {"Draft", "Approved", "Revised", "Reversed"}
_WORK_STATUSES = {"Open", "Closed"}


@dataclass
class Org:
    employees: dict
    work: dict
    succ: dict            # prerequisite -> [dependents] (impact flows prerequisite -> dependent)
    decisions: list
    raw_edges: list | None = None
    # Canonical source rows preserve malformed and duplicate records for validation.
    employee_rows: list[dict] = field(default_factory=list)
    work_rows: list[dict] = field(default_factory=list)
    dependency_rows: list[dict] = field(default_factory=list)
    decision_rows: list[dict] = field(default_factory=list)
    ingest_issues: list[Issue] = field(default_factory=list)
    rules: list[dict] = field(default_factory=list)

    @classmethod
    def load(
        cls,
        path: str | PathLike[str] | bytes | bytearray | memoryview | BinaryIO,
        source_mapping: Mapping[str, Mapping[str, str]] = WORKBOOK_COLUMN_MAP,
    ) -> "Org":
        """Load a workbook path or in-memory bytes into canonical Org records.

        ``source_mapping`` is an optional source-header → canonical-field map.
        Existing ``Org.load(path)`` callers keep the same behavior and signature
        compatibility; uploaded bytes and seekable/non-seekable binary streams
        can be passed directly as well.
        """
        source = _workbook_source(path)
        try:
            excel = pd.ExcelFile(source)
        except Exception as exc:
            raise ValueError(f"unable to read workbook: {exc}") from exc

        required_sheets = tuple(source_mapping)
        absent_sheets = [sheet for sheet in required_sheets if sheet not in excel.sheet_names]
        if absent_sheets:
            excel.close()
            raise ValueError(f"missing workbook sheets: {', '.join(absent_sheets)}")

        rows_by_sheet: dict[str, list[dict[str, Any]]] = {}
        ingest_issues: list[Issue] = []
        for sheet in required_sheets:
            frame = pd.read_excel(excel, sheet_name=sheet, keep_default_na=False)
            source_rows = frame.to_dict(orient="records")
            canonical_rows, missing_headers = canonicalize_records(
                sheet,
                source_rows,
                source_mapping=source_mapping,
                source_columns=[str(column) for column in frame.columns],
            )
            for header in missing_headers:
                if source_mapping[sheet].get(header) in _OPTIONAL_CANONICAL_FIELDS:
                    continue
                ingest_issues.append(Issue(
                    severity="blocking",
                    code="missing_column",
                    message=f"{sheet} is missing required column {header}",
                    ref=f"{sheet}!{header}",
                ))
            rows_by_sheet[sheet] = canonical_rows
        rules = []
        if "Rules" in excel.sheet_names:
            rules = pd.read_excel(excel, sheet_name="Rules", keep_default_na=False).to_dict(orient="records")
        excel.close()

        # Detect duplicate keys before building the indexes used by the engine.
        for rows, field_name, code, label in (
            (rows_by_sheet["Employees"], "employee_id", "duplicate_employee_id", "employee"),
            (rows_by_sheet["Work_Items"], "work_id", "duplicate_work_id", "work item"),
            (rows_by_sheet["Decisions"], "decision_id", "duplicate_decision_id", "decision"),
        ):
            for value in _duplicate_values(rows, field_name):
                ingest_issues.append(_issue("blocking", code, f"{label} ID {value} occurs more than once", value))

        employees = _first_by_id(rows_by_sheet["Employees"], "employee_id")
        work = _first_by_id(rows_by_sheet["Work_Items"], "work_id")
        decisions = [_canonical_decision(row) for row in rows_by_sheet["Decisions"]]
        decisions = sorted(decisions, key=lambda row: (_timestamp_sort_key(row.get("timestamp")), str(row.get("decision_id") or "")))

        succ: dict[Any, list[Any]] = {work_id: [] for work_id in work}
        raw_edges: list[tuple[Any, Any]] = []
        seen_edges: set[tuple[Any, Any]] = set()
        dependencies = rows_by_sheet["Dependencies"]
        for edge in dependencies:
            dependent = edge.get("dependent_work_id")
            prerequisite = edge.get("prerequisite_work_id")
            relationship = edge.get("relationship")
            if relationship != "requires" or not _contains(work, dependent) or not _contains(work, prerequisite):
                continue
            key = (prerequisite, dependent)
            if key in seen_edges:
                continue
            seen_edges.add(key)
            succ[prerequisite].append(dependent)
            raw_edges.append(key)
        for dependents in succ.values():
            dependents.sort(key=str)

        return cls(
            employees=employees,
            work=work,
            succ=succ,
            decisions=decisions,
            rules=rules,
            raw_edges=raw_edges,
            employee_rows=rows_by_sheet["Employees"],
            work_rows=rows_by_sheet["Work_Items"],
            dependency_rows=dependencies,
            decision_rows=rows_by_sheet["Decisions"],
            ingest_issues=ingest_issues,
        )


def _workbook_source(source: Any) -> Any:
    if isinstance(source, (bytes, bytearray, memoryview)):
        return BytesIO(bytes(source))
    if isinstance(source, PathLike):
        return fspath(source)
    if hasattr(source, "read"):
        try:
            if hasattr(source, "seek"):
                source.seek(0)
            payload = source.read()
        except Exception as exc:
            raise ValueError(f"unable to read workbook stream: {exc}") from exc
        if isinstance(payload, str):
            raise TypeError("workbook streams must provide bytes")
        return BytesIO(payload)
    if isinstance(source, str):
        return source
    raise TypeError("workbook must be a filesystem path, path-like object, bytes, or binary stream")


def _canonical_decision(row: dict[str, Any]) -> dict[str, Any]:
    normalized = dict(row)
    timestamp = normalized.get("timestamp")
    if isinstance(timestamp, (date, datetime)):
        normalized["timestamp"] = timestamp.isoformat(sep=" ") if isinstance(timestamp, datetime) else timestamp.isoformat()
    elif not is_missing(timestamp):
        normalized["timestamp"] = str(timestamp)
    return normalized


def _timestamp_sort_key(value: Any) -> str:
    return "" if is_missing(value) else str(value)


def _valid_id(value: Any) -> bool:
    return isinstance(value, str) and bool(value.strip())


def _contains(container: Any, value: Any) -> bool:
    """Membership that treats malformed unhashable references as unknown."""
    try:
        return value in container
    except TypeError:
        return False


def _lookup(mapping: Mapping[Any, Any], value: Any) -> Any:
    """Dictionary lookup that treats malformed unhashable IDs as absent."""
    try:
        return mapping.get(value)
    except TypeError:
        return None


def _first_by_id(rows: list[dict], field_name: str) -> dict:
    result = {}
    for row in rows:
        identifier = row.get(field_name)
        if is_missing(identifier):
            continue
        try:
            if identifier not in result:
                result[identifier] = row
        except TypeError:
            # Invalid unhashable identifiers remain in source rows and are
            # reported by validation; they cannot index graph/domain records.
            continue
    return result


def _duplicate_values(rows: list[dict], field_name: str) -> list[Any]:
    counts = Counter()
    for row in rows:
        value = row.get(field_name)
        if is_missing(value):
            continue
        try:
            counts[value] += 1
        except TypeError:
            counts[repr(value)] += 1
    return sorted((value for value, count in counts.items() if count > 1), key=str)


def _row_ref(identifier: Any, sheet: str, index: int) -> str:
    return str(identifier) if not is_missing(identifier) else f"{sheet}!row:{index + 2}"


def _issue(severity: str, code: str, message: str, ref: Any) -> Issue:
    return Issue(severity=severity, code=code, message=message, ref=None if is_missing(ref) else str(ref))


def _parse_date(value: Any) -> date | None:
    if is_missing(value):
        return None
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    if isinstance(value, str):
        try:
            return datetime.fromisoformat(value.strip().replace("Z", "+00:00")).date()
        except ValueError:
            try:
                return date.fromisoformat(value.strip())
            except ValueError:
                return None
    return None


def _parse_timestamp(value: Any) -> datetime | None:
    if is_missing(value):
        return None
    if isinstance(value, datetime):
        return value
    if isinstance(value, date):
        return datetime.combine(value, time.min)
    if isinstance(value, str):
        try:
            return datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
        except ValueError:
            return None
    return None


def _comparable_timestamp(value: datetime) -> datetime:
    if value.tzinfo is not None:
        return value.astimezone(timezone.utc).replace(tzinfo=None)
    return value


def _rows(org: Org, attribute: str, indexed: dict | list) -> list[dict]:
    stored = getattr(org, attribute, None)
    if stored:
        return stored
    return list(indexed.values()) if isinstance(indexed, dict) else list(indexed)


def _cycle_components(work_ids: set[Any], succ: dict[Any, list[Any]]) -> list[list[Any]]:
    """Return cyclic SCCs deterministically using iterative Kosaraju traversal."""
    reverse: dict[Any, list[Any]] = {node: [] for node in work_ids}
    for source in work_ids:
        for target in succ.get(source, []):
            if target in reverse:
                reverse[target].append(source)
    for nodes in reverse.values():
        nodes.sort(key=str)

    visited = set()
    finish_order = []
    for root in sorted(work_ids, key=str):
        if root in visited:
            continue
        stack = [(root, False)]
        while stack:
            node, exiting = stack.pop()
            if exiting:
                finish_order.append(node)
                continue
            if node in visited:
                continue
            visited.add(node)
            stack.append((node, True))
            for child in reversed(sorted(succ.get(node, []), key=str)):
                if child in work_ids and child not in visited:
                    stack.append((child, False))

    visited.clear()
    components = []
    for root in reversed(finish_order):
        if root in visited:
            continue
        component = []
        stack = [root]
        visited.add(root)
        while stack:
            node = stack.pop()
            component.append(node)
            for parent in reversed(reverse.get(node, [])):
                if parent not in visited:
                    visited.add(parent)
                    stack.append(parent)
        component.sort(key=str)
        if len(component) > 1 or root in succ.get(root, []):
            components.append(component)
    return sorted(components, key=lambda component: tuple(map(str, component)))


def validate_org(org: Org) -> list[Issue]:
    """Validate canonical organization rows without mutating or dropping them."""
    out = list(getattr(org, "ingest_issues", []))
    employees = _rows(org, "employee_rows", org.employees)
    work_items = _rows(org, "work_rows", org.work)
    dependencies = _rows(org, "dependency_rows", [])
    decisions = _rows(org, "decision_rows", org.decisions)
    if not dependencies and getattr(org, "raw_edges", None):
        dependencies = [
            {"dependent_work_id": dependent, "prerequisite_work_id": prerequisite, "relationship": "requires"}
            for prerequisite, dependent in org.raw_edges
        ]

    employee_ids = set(org.employees)
    work_ids = set(org.work)
    decision_by_id = {}

    for value in _duplicate_values(employees, "employee_id"):
        out.append(_issue("blocking", "duplicate_employee_id", f"employee ID {value} occurs more than once", value))
    for index, employee in enumerate(employees):
        employee_id = employee.get("employee_id")
        ref = _row_ref(employee_id, "Employees", index)
        if not _valid_id(employee_id):
            out.append(_issue("blocking", "missing_employee_id", "employee_id is required and must be a nonblank string", ref))
        for field_name in ("team", "role"):
            if is_missing(employee.get(field_name)):
                out.append(_issue("blocking", "missing_employee_field", f"{field_name} is required", ref))
        clearance = employee.get("clearance")
        if not _contains(CLEARANCE_RANK, clearance):
            out.append(_issue("blocking", "bad_clearance", f"invalid clearance {clearance}", ref))
        manager_id = employee.get("manager_id")
        if not is_missing(manager_id) and not _contains(employee_ids, manager_id):
            out.append(_issue("warning", "missing_manager", f"manager {manager_id} is unknown", ref))

    for value in _duplicate_values(work_items, "work_id"):
        out.append(_issue("blocking", "duplicate_work_id", f"work ID {value} occurs more than once", value))
    for index, item in enumerate(work_items):
        work_id = item.get("work_id")
        ref = _row_ref(work_id, "Work_Items", index)
        if not _valid_id(work_id):
            out.append(_issue("blocking", "missing_work_id", "work_id is required and must be a nonblank string", ref))
        for field_name, code in (("program_id", "missing_program"), ("deliverable", "missing_deliverable"), ("team", "missing_work_field")):
            if is_missing(item.get(field_name)):
                out.append(_issue("blocking", code, f"{field_name} is required", ref))
        owner_id = item.get("owner_id")
        if is_missing(owner_id) or not _contains(employee_ids, owner_id):
            out.append(_issue("blocking", "missing_owner", f"owner {owner_id} is missing or unknown", ref))
        status = item.get("status")
        if not _contains(_WORK_STATUSES, status):
            out.append(_issue("blocking", "bad_status", f"invalid work status {status}", ref))
        if not _contains(CLEARANCE_RANK, item.get("visibility")):
            out.append(_issue("blocking", "bad_visibility", f"invalid work visibility {item.get('visibility')}", ref))
        due_date = item.get("due_date")
        if _parse_date(due_date) is None:
            out.append(_issue("blocking", "bad_due_date", f"invalid due_date {due_date}", ref))

    seen_edges = set()
    for index, edge in enumerate(dependencies):
        dependent = edge.get("dependent_work_id")
        prerequisite = edge.get("prerequisite_work_id")
        relationship = edge.get("relationship")
        edge_ref = f"{dependent}->{prerequisite}" if not is_missing(dependent) or not is_missing(prerequisite) else f"Dependencies!row:{index + 2}"
        if is_missing(dependent) or not _contains(work_ids, dependent):
            out.append(_issue("blocking", "missing_dependent", f"dependent work item {dependent} is missing or unknown", edge_ref))
        if is_missing(prerequisite) or not _contains(work_ids, prerequisite):
            out.append(_issue("blocking", "missing_prerequisite", f"prerequisite work item {prerequisite} is missing or unknown", edge_ref))
        if relationship != "requires":
            out.append(_issue("blocking", "unsupported_relationship", f"unsupported dependency relationship {relationship}", edge_ref))
        try:
            pair = (prerequisite, dependent)
            if pair in seen_edges:
                out.append(_issue("blocking", "duplicate_dependency", f"dependency {dependent} requires {prerequisite} is duplicated", edge_ref))
            else:
                seen_edges.add(pair)
        except TypeError:
            # Invalid unhashable endpoints are reported above and retained in
            # dependency_rows; they cannot participate in duplicate indexing.
            pass
        if not is_missing(dependent) and dependent == prerequisite:
            out.append(_issue("blocking", "self_dependency", f"work item {dependent} depends on itself", edge_ref))
        if _contains(org.work, dependent) and _contains(org.work, prerequisite):
            dependent_program = org.work[dependent].get("program_id")
            prerequisite_program = org.work[prerequisite].get("program_id")
            if dependent_program != prerequisite_program:
                out.append(_issue("warning", "cross_program_dependency", "dependency crosses program boundaries", edge_ref))

    for component in _cycle_components(work_ids, org.succ):
        out.append(_issue("warning", "cycle_detected", f"dependency cycle detected among work items {', '.join(map(str, component))}", ",".join(map(str, component))))

    for value in _duplicate_values(decisions, "decision_id"):
        out.append(_issue("blocking", "duplicate_decision_id", f"decision ID {value} occurs more than once", value))
    for index, decision in enumerate(decisions):
        decision_id = decision.get("decision_id")
        ref = _row_ref(decision_id, "Decisions", index)
        if not _valid_id(decision_id):
            out.append(_issue("blocking", "missing_decision_id", "decision_id is required and must be a nonblank string", ref))
        if not is_missing(decision_id) and not _contains(decision_by_id, decision_id):
            try:
                decision_by_id[decision_id] = decision
            except TypeError:
                # Invalid unhashable identifiers remain reportable from rows.
                pass

        timestamp = _parse_timestamp(decision.get("timestamp"))
        if timestamp is None:
            out.append(_issue("blocking", "invalid_timestamp", f"invalid decision timestamp {decision.get('timestamp')}", ref))
        for field_name in ("program_id", "decision_text"):
            if is_missing(decision.get(field_name)):
                out.append(_issue("blocking", f"missing_{field_name}", f"{field_name} is required", ref))

        root_id = decision.get("root_work_id")
        if is_missing(root_id) or not _contains(work_ids, root_id):
            out.append(_issue("blocking", "missing_root", f"root work item {root_id} is missing or unknown", ref))
        elif decision.get("program_id") != org.work[root_id].get("program_id"):
            out.append(_issue("blocking", "root_program_mismatch", f"root work item {root_id} belongs to another program", ref))

        decider_id = decision.get("decider_id")
        if is_missing(decider_id) or not _contains(employee_ids, decider_id):
            out.append(_issue("blocking", "missing_decider", f"decider {decider_id} is missing or unknown", ref))
        if not _contains(_DECISION_TYPES, decision.get("decision_type")):
            out.append(_issue("blocking", "bad_decision_type", f"invalid decision type {decision.get('decision_type')}", ref))
        if not _contains(_DECISION_STATUSES, decision.get("status")):
            out.append(_issue("blocking", "bad_decision_status", f"invalid decision status {decision.get('status')}", ref))
        if not _contains(CLEARANCE_RANK, decision.get("visibility")):
            out.append(_issue("blocking", "bad_decision_visibility", f"invalid decision visibility {decision.get('visibility')}", ref))

    for index, decision in enumerate(decisions):
        reverses_id = decision.get("reverses_id")
        is_reverse = decision.get("decision_type") == "Reverse"
        ref = _row_ref(decision.get("decision_id"), "Decisions", index)
        if is_reverse and is_missing(reverses_id):
            out.append(_issue("blocking", "missing_reversal_target", "Reverse decision requires reverses_id", ref))
            continue
        if is_missing(reverses_id):
            continue
        if not is_reverse:
            out.append(_issue("blocking", "reversal_type_mismatch", "reverses_id is only valid for a Reverse decision", ref))
        target = _lookup(decision_by_id, reverses_id)
        if target is None:
            out.append(_issue("blocking", "missing_reversal_target", f"reversal target {reverses_id} is unknown", ref))
            continue
        current_ts = _parse_timestamp(decision.get("timestamp"))
        target_ts = _parse_timestamp(target.get("timestamp"))
        if current_ts is not None and target_ts is not None and _comparable_timestamp(target_ts) >= _comparable_timestamp(current_ts):
            out.append(_issue("blocking", "reversal_target_not_earlier", f"reversal target {reverses_id} must be earlier", ref))
        if (
            target is decision
            or target.get("status") != "Approved"
            or target.get("decision_type") == "Reverse"
            or not is_missing(target.get("reverses_id"))
        ):
            out.append(_issue("blocking", "ineligible_reversal_target", f"reversal target {reverses_id} is not an eligible approved decision", ref))
            continue
        current_ts = _parse_timestamp(decision.get("timestamp"))
        already_reversed = any(
            candidate is not decision
            and candidate.get("reverses_id") == reverses_id
            and candidate.get("decision_type") == "Reverse"
            and candidate.get("status") == "Approved"
            and _parse_timestamp(candidate.get("timestamp")) is not None
            and current_ts is not None
            and _comparable_timestamp(_parse_timestamp(candidate.get("timestamp"))) <= _comparable_timestamp(current_ts)
            for candidate in decisions
        )
        if already_reversed:
            out.append(_issue("blocking", "ineligible_reversal_target", f"reversal target {reverses_id} was already reversed", ref))

    unique = {}
    for item in out:
        key = (item.severity, item.code, item.message, item.ref)
        unique.setdefault(key, item)
    return list(unique.values())
