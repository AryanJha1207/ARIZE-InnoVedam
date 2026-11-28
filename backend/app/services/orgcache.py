"""Shared workbook loader to avoid circular imports between api/org.py and main.py."""
from __future__ import annotations

import functools
from pathlib import Path

from app.core.ingest import Org
from app.schemas import Employee

_WORKBOOK_PATH = Path(__file__).parent.parent.parent.parent / "data" / "PS02_Ripple_Effect.xlsx"


@functools.lru_cache(maxsize=1)
def _load_org() -> Org:
    return Org.load(_WORKBOOK_PATH)


def workbook_employees() -> dict[str, Employee]:
    """Return {employee_id: Employee} from the workbook."""
    org = _load_org()
    return org.employees_by_id


def workbook_employee_list() -> list[Employee]:
    """Return the list of all employees."""
    org = _load_org()
    return org.employees
