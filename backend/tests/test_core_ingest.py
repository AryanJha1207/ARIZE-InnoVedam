from __future__ import annotations

from io import BytesIO

import pandas as pd
import pytest

from app.core import Org, validate_org
from app.core.columns import WORKBOOK_COLUMN_MAP


def tables() -> dict[str, list[dict]]:
    return {
        "Employees": [
            {"employee_id": "E1", "team": "Product", "role": "Owner", "manager_id": None, "clearance": "Internal"},
            {"employee_id": "E2", "team": "Engineering", "role": "Builder", "manager_id": "E1", "clearance": "Confidential"},
        ],
        "Work_Items": [
            {"work_id": "W1", "program_id": "P1", "deliverable": "Scope", "owner_id": "E1", "team": "Product", "status": "Open", "due_date": "2026-12-01", "visibility": "Internal"},
            {"work_id": "W2", "program_id": "P1", "deliverable": "Build", "owner_id": "E2", "team": "Engineering", "status": "Closed", "due_date": "2026-12-02", "visibility": "Confidential"},
        ],
        "Dependencies": [
            {"dependent_work_id": "W2", "prerequisite_work_id": "W1", "relationship": "requires"},
        ],
        "Decisions": [
            {"decision_id": "B1", "timestamp": "2026-12-01 09:00:00", "program_id": "P1", "root_work_id": "W1", "decider_id": "E1", "decision_type": "Suspend", "status": "Approved", "visibility": "Internal", "reverses_id": None, "decision_text": "Suspend scope"},
        ],
    }


def write_workbook(path, content: dict[str, list[dict]]) -> None:
    with pd.ExcelWriter(path) as writer:
        for sheet, rows in content.items():
            pd.DataFrame(rows).to_excel(writer, sheet_name=sheet, index=False)


def load_workbook(tmp_path, content: dict[str, list[dict]]) -> tuple[Org, bytes]:
    path = tmp_path / "synthetic.xlsx"
    write_workbook(path, content)
    return Org.load(path), path.read_bytes()


def issue_map(org: Org):
    return {(item.code, item.ref): item for item in validate_org(org)}


def test_path_bytes_and_stream_inputs_produce_equivalent_org(tmp_path):
    content = tables()
    path = tmp_path / "org.xlsx"
    write_workbook(path, content)
    path_org = Org.load(path)
    raw = path.read_bytes()
    bytes_org = Org.load(raw)
    stream_org = Org.load(BytesIO(raw))
    assert path_org.employees == bytes_org.employees == stream_org.employees
    assert path_org.work == bytes_org.work == stream_org.work
    assert path_org.succ == bytes_org.succ == stream_org.succ
    assert path_org.raw_edges == bytes_org.raw_edges == stream_org.raw_edges
    assert path_org.decisions == bytes_org.decisions == stream_org.decisions


def test_source_column_mapping_can_adapt_headers_without_changing_org_fields(tmp_path):
    content = tables()
    content["Employees"] = [
        {"employee_key": row["employee_id"], **{k: v for k, v in row.items() if k != "employee_id"}}
        for row in content["Employees"]
    ]
    mapping = {sheet: dict(columns) for sheet, columns in WORKBOOK_COLUMN_MAP.items()}
    mapping["Employees"]["employee_key"] = mapping["Employees"].pop("employee_id")
    path = tmp_path / "mapped.xlsx"
    write_workbook(path, content)
    org = Org.load(path, source_mapping=mapping)
    assert set(org.employees) == {"E1", "E2"}
    assert not validate_org(org)


def test_blank_manager_and_reversal_values_normalize_to_none(tmp_path):
    content = tables()
    content["Employees"][0]["manager_id"] = float("nan")
    content["Decisions"][0]["reverses_id"] = float("nan")
    org, _ = load_workbook(tmp_path, content)
    assert org.employees["E1"]["manager_id"] is None
    assert org.decisions[0]["reverses_id"] is None


def test_optional_manager_and_reversal_columns_may_be_absent(tmp_path):
    content = tables()
    content["Employees"] = [{key: value for key, value in row.items() if key != "manager_id"} for row in content["Employees"]]
    content["Decisions"] = [{key: value for key, value in row.items() if key != "reverses_id"} for row in content["Decisions"]]
    org, _ = load_workbook(tmp_path, content)
    assert all(row["manager_id"] is None for row in org.employee_rows)
    assert all(row["reverses_id"] is None for row in org.decision_rows)
    assert "missing_column" not in {issue.code for issue in validate_org(org)}


def test_malformed_rows_are_preserved_and_reported_without_silent_defaults(tmp_path):
    content = tables()
    content["Employees"].extend([
        {"employee_id": "E1", "team": "Duplicate", "role": "Bad", "manager_id": "E404", "clearance": "TopSecret"},
        {"employee_id": None, "team": None, "role": "Missing", "manager_id": None, "clearance": "Internal"},
    ])
    content["Work_Items"].extend([
        {"work_id": "W1", "program_id": "P1", "deliverable": "Duplicate", "owner_id": "E1", "team": "Product", "status": "Open", "due_date": "2026-12-04", "visibility": "Internal"},
        {"work_id": "W3", "program_id": None, "deliverable": None, "owner_id": "E404", "team": "Team", "status": "Done", "due_date": "not-a-date", "visibility": "TopSecret"},
    ])
    content["Dependencies"].extend([
        {"dependent_work_id": "W2", "prerequisite_work_id": "W1", "relationship": "requires"},
        {"dependent_work_id": "W3", "prerequisite_work_id": "W2", "relationship": "blocks"},
        {"dependent_work_id": "W404", "prerequisite_work_id": "W1", "relationship": "requires"},
        {"dependent_work_id": "W2", "prerequisite_work_id": "W404", "relationship": "requires"},
        {"dependent_work_id": "W1", "prerequisite_work_id": "W1", "relationship": "requires"},
        {"dependent_work_id": "W3", "prerequisite_work_id": "W1", "relationship": "requires"},
    ])
    content["Decisions"].extend([
        {"decision_id": "B1", "timestamp": "bad-time", "program_id": "P1", "root_work_id": "W404", "decider_id": "E404", "decision_type": "Mystery", "status": "Ready", "visibility": "TopSecret", "reverses_id": "B404", "decision_text": "bad"},
    ])
    org, _ = load_workbook(tmp_path, content)
    found = issue_map(org)
    codes = {code for code, _ref in found}
    assert {"duplicate_employee_id", "missing_employee_id", "bad_clearance", "missing_manager"} <= codes
    assert {"duplicate_work_id", "missing_program", "missing_deliverable", "missing_owner", "bad_status", "bad_visibility", "bad_due_date"} <= codes
    assert {"duplicate_dependency", "unsupported_relationship", "missing_dependent", "missing_prerequisite", "self_dependency"} <= codes
    assert {"duplicate_decision_id", "invalid_timestamp", "missing_root", "missing_decider", "bad_decision_type", "bad_decision_status", "bad_decision_visibility", "missing_reversal_target"} <= codes
    assert found[("missing_manager", "E1")].severity == "warning"
    assert found[("duplicate_work_id", "W1")].severity == "blocking"
    assert len(org.employee_rows) == 4
    assert len(org.work_rows) == 4
    assert len(org.dependency_rows) == 7
    assert len(org.decision_rows) == 2
    assert found[("cycle_detected", "W1")].severity == "warning"
    assert org.work["W3"]["due_date"] == "not-a-date"
    assert org.work["W3"]["owner_id"] == "E404"
    assert "W3" not in org.succ["W2"]  # unsupported `blocks` is never treated as `requires`


def test_duplicate_edges_cycles_and_cross_program_edges_have_stable_severities(tmp_path):
    content = tables()
    content["Work_Items"].append({"work_id": "W3", "program_id": "P2", "deliverable": "Other", "owner_id": "E1", "team": "Product", "status": "Open", "due_date": "2026-12-03", "visibility": "Internal"})
    content["Dependencies"].extend([
        {"dependent_work_id": "W2", "prerequisite_work_id": "W1", "relationship": "requires"},
        {"dependent_work_id": "W1", "prerequisite_work_id": "W2", "relationship": "requires"},
        {"dependent_work_id": "W3", "prerequisite_work_id": "W1", "relationship": "requires"},
    ])
    org, _ = load_workbook(tmp_path, content)
    issues = validate_org(org)
    selected = [item for item in issues if item.code in {"duplicate_dependency", "cycle_detected", "cross_program_dependency"}]
    assert [(item.code, item.severity) for item in selected] == [
        ("duplicate_dependency", "blocking"),
        ("cross_program_dependency", "warning"),
        ("cycle_detected", "warning"),
    ]


def test_reversal_target_must_be_earlier_and_eligible(tmp_path):
    content = tables()
    content["Decisions"].extend([
        {"decision_id": "B2", "timestamp": "2026-12-01 09:00:00", "program_id": "P1", "root_work_id": "W1", "decider_id": "E1", "decision_type": "Reverse", "status": "Approved", "visibility": "Internal", "reverses_id": "B1", "decision_text": "Reverse B1"},
        {"decision_id": "B3", "timestamp": "2026-12-02 09:00:00", "program_id": "P1", "root_work_id": "W1", "decider_id": "E1", "decision_type": "Reverse", "status": "Approved", "visibility": "Internal", "reverses_id": "B2", "decision_text": "Reverse B2"},
    ])
    org, _ = load_workbook(tmp_path, content)
    found = issue_map(org)
    assert ("reversal_target_not_earlier", "B2") in found
    assert ("ineligible_reversal_target", "B3") in found


def test_missing_required_source_column_is_a_blocking_issue(tmp_path):
    content = tables()
    content["Work_Items"] = [{key: value for key, value in row.items() if key != "visibility"} for row in content["Work_Items"]]
    org, _ = load_workbook(tmp_path, content)
    issue = next(item for item in validate_org(org) if item.code == "missing_column")
    assert issue.severity == "blocking"
    assert issue.ref == "Work_Items!visibility"


def test_missing_workbook_sheet_is_not_silently_ignored(tmp_path):
    content = tables()
    del content["Dependencies"]
    path = tmp_path / "missing-sheet.xlsx"
    write_workbook(path, content)
    with pytest.raises(ValueError, match="missing workbook sheets"):
        Org.load(path)


def test_unhashable_malformed_ids_are_reported_instead_of_crashing():
    org = Org(
        employees={},
        work={},
        succ={},
        decisions=[],
        employee_rows=[{"employee_id": [], "team": "Team", "role": "Role", "manager_id": [], "clearance": []}],
        work_rows=[{"work_id": [], "program_id": None, "deliverable": None, "owner_id": [], "team": None,
                    "status": [], "due_date": "invalid", "visibility": []}],
        dependency_rows=[{"dependent_work_id": [], "prerequisite_work_id": {}, "relationship": []}],
        decision_rows=[{"decision_id": [], "timestamp": "invalid", "program_id": None, "root_work_id": [],
                        "decider_id": [], "decision_type": [], "status": [], "visibility": [],
                        "reverses_id": []}],
    )
    codes = {issue.code for issue in validate_org(org)}
    assert {"missing_employee_id", "bad_clearance", "missing_work_id", "bad_status", "bad_visibility",
            "missing_dependent", "missing_prerequisite", "missing_decision_id", "invalid_timestamp"} <= codes
