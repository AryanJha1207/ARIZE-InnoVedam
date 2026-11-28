"""Workbook column mappings and canonical row conversion.

Source-specific headers belong here. The returned dictionaries use the stable
canonical field names consumed by ingestion validation and the rules engine.
"""
from __future__ import annotations

from typing import Any, Mapping


WORKBOOK_COLUMN_MAP: dict[str, dict[str, str]] = {
    "Employees": {
        "employee_id": "employee_id",
        "team": "team",
        "role": "role",
        "manager_id": "manager_id",
        "clearance": "clearance",
    },
    "Work_Items": {
        "work_id": "work_id",
        "program_id": "program_id",
        "deliverable": "deliverable",
        "owner_id": "owner_id",
        "team": "team",
        "status": "status",
        "due_date": "due_date",
        "visibility": "visibility",
    },
    "Dependencies": {
        "dependent_work_id": "dependent_work_id",
        "prerequisite_work_id": "prerequisite_work_id",
        "relationship": "relationship",
    },
    "Decisions": {
        "decision_id": "decision_id",
        "timestamp": "timestamp",
        "program_id": "program_id",
        "root_work_id": "root_work_id",
        "decider_id": "decider_id",
        "decision_type": "decision_type",
        "status": "status",
        "visibility": "visibility",
        "reverses_id": "reverses_id",
        "decision_text": "decision_text",
    },
}


def is_missing(value: Any) -> bool:
    """Recognize None, pandas NaN/NaT, and blank optional cells as missing."""
    if value is None:
        return True
    if isinstance(value, str):
        return not value.strip()
    try:
        import pandas as pd

        result = pd.isna(value)
        return bool(result)
    except (ImportError, TypeError, ValueError):
        return False


def normalize_cell(value: Any) -> Any:
    """Normalize blank cells to None while preserving all nonblank values."""
    return None if is_missing(value) else value


def canonicalize_records(
    sheet: str,
    records: list[dict[str, Any]],
    source_mapping: Mapping[str, Mapping[str, str]] = WORKBOOK_COLUMN_MAP,
    source_columns: list[str] | None = None,
) -> tuple[list[dict[str, Any]], list[str]]:
    """Map source header names to canonical names, returning missing headers."""
    mapping = source_mapping[sheet]
    available = set(source_columns) if source_columns is not None else (set(records[0]) if records else set(mapping))
    missing_headers = [header for header in mapping if header not in available]
    canonical_rows = [
        {
            canonical: normalize_cell(record.get(source))
            for source, canonical in mapping.items()
        }
        for record in records
    ]
    return canonical_rows, missing_headers
