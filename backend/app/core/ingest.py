"""Ingest the PS02_Ripple_Effect.xlsx workbook into validated in-memory structures."""
from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path

import pandas as pd

from app.schemas import Decision, Dependency, Employee, Rule, WorkItem


@dataclass
class Org:
    """Validated organisation data loaded from the workbook."""

    employees: list[Employee] = field(default_factory=list)
    work_items: list[WorkItem] = field(default_factory=list)
    dependencies: list[Dependency] = field(default_factory=list)
    decisions: list[Decision] = field(default_factory=list)
    rules: list[Rule] = field(default_factory=list)

    # Lookup maps (built in _build_indices)
    employees_by_id: dict[str, Employee] = field(default_factory=dict)
    work_items_by_id: dict[str, WorkItem] = field(default_factory=dict)
    decisions_by_id: dict[str, Decision] = field(default_factory=dict)

    # prerequisite -> list[dependent]
    graph: dict[str, list[str]] = field(default_factory=dict)

    def _build_indices(self) -> None:
        self.employees_by_id = {e.employee_id: e for e in self.employees}
        self.work_items_by_id = {w.work_id: w for w in self.work_items}
        self.decisions_by_id = {d.decision_id: d for d in self.decisions}
        # Build the dependency graph: prerequisite -> [dependents]
        self.graph = {}
        for dep in self.dependencies:
            self.graph.setdefault(dep.prerequisite_work_id, []).append(dep.dependent_work_id)

    @classmethod
    def load(cls, path: str | Path) -> "Org":
        """Load and validate the workbook at *path*."""
        path = Path(path)
        xl = pd.ExcelFile(path)

        employees = _parse_employees(xl)
        work_items = _parse_work_items(xl)
        dependencies = _parse_dependencies(xl)
        decisions = _parse_decisions(xl)
        rules = _parse_rules(xl)

        org = cls(
            employees=employees,
            work_items=work_items,
            dependencies=dependencies,
            decisions=decisions,
            rules=rules,
        )
        org._build_indices()
        validate_org(org)
        return org


def validate_org(org: Org) -> list[str]:
    """Validate referential integrity.  Returns list of issues (empty = OK)."""
    issues: list[str] = []
    emp_ids = set(org.employees_by_id)
    work_ids = set(org.work_items_by_id)

    for w in org.work_items:
        if w.owner_id not in emp_ids:
            issues.append(f"Work item {w.work_id} references unknown owner {w.owner_id}")
    for e in org.employees:
        if e.manager_id and e.manager_id not in emp_ids:
            issues.append(f"Employee {e.employee_id} references unknown manager {e.manager_id}")
    for dep in org.dependencies:
        if dep.dependent_work_id not in work_ids:
            issues.append(f"Dependency references unknown dependent {dep.dependent_work_id}")
        if dep.prerequisite_work_id not in work_ids:
            issues.append(f"Dependency references unknown prerequisite {dep.prerequisite_work_id}")
    for d in org.decisions:
        if d.root_work_id not in work_ids:
            issues.append(f"Decision {d.decision_id} references unknown root {d.root_work_id}")
        if d.decider_id not in emp_ids:
            issues.append(f"Decision {d.decision_id} references unknown decider {d.decider_id}")
        if d.reverses_id and d.reverses_id not in {dd.decision_id for dd in org.decisions}:
            issues.append(f"Decision {d.decision_id} reverses unknown decision {d.reverses_id}")
    if issues:
        raise ValueError("Validation errors:\n" + "\n".join(issues))
    return issues


# ---------------------------------------------------------------------------
# Sheet parsers
# ---------------------------------------------------------------------------

def _parse_employees(xl: pd.ExcelFile) -> list[Employee]:
    df = xl.parse("Employees")
    result = []
    for _, row in df.iterrows():
        result.append(Employee(
            employee_id=str(row["employee_id"]).strip(),
            team=str(row["team"]).strip(),
            role=str(row["role"]).strip(),
            manager_id=None if pd.isna(row["manager_id"]) else str(row["manager_id"]).strip(),
            clearance=str(row["clearance"]).strip(),
        ))
    return result


def _parse_work_items(xl: pd.ExcelFile) -> list[WorkItem]:
    df = xl.parse("Work_Items")
    result = []
    for _, row in df.iterrows():
        result.append(WorkItem(
            work_id=str(row["work_id"]).strip(),
            program_id=str(row["program_id"]).strip(),
            deliverable=str(row["deliverable"]).strip(),
            owner_id=str(row["owner_id"]).strip(),
            team=str(row["team"]).strip(),
            status=str(row["status"]).strip(),
            due_date=str(row["due_date"]).strip(),
            visibility=str(row["visibility"]).strip(),
        ))
    return result


def _parse_dependencies(xl: pd.ExcelFile) -> list[Dependency]:
    df = xl.parse("Dependencies")
    result = []
    for _, row in df.iterrows():
        result.append(Dependency(
            dependent_work_id=str(row["dependent_work_id"]).strip(),
            prerequisite_work_id=str(row["prerequisite_work_id"]).strip(),
            relationship=str(row["relationship"]).strip(),
        ))
    return result


def _parse_decisions(xl: pd.ExcelFile) -> list[Decision]:
    df = xl.parse("Decisions")
    result = []
    for _, row in df.iterrows():
        result.append(Decision(
            decision_id=str(row["decision_id"]).strip(),
            timestamp=str(row["timestamp"]).strip(),
            program_id=str(row["program_id"]).strip(),
            root_work_id=str(row["root_work_id"]).strip(),
            decider_id=str(row["decider_id"]).strip(),
            decision_type=str(row["decision_type"]).strip(),
            status=str(row["status"]).strip(),
            visibility=str(row["visibility"]).strip(),
            reverses_id=None if pd.isna(row["reverses_id"]) else str(row["reverses_id"]).strip(),
            decision_text=str(row["decision_text"]).strip(),
        ))
    return result


def _parse_rules(xl: pd.ExcelFile) -> list[Rule]:
    df = xl.parse("Rules")
    result = []
    for _, row in df.iterrows():
        result.append(Rule(
            rule=str(row["rule"]).strip(),
            description=str(row["description"]).strip(),
        ))
    return result
