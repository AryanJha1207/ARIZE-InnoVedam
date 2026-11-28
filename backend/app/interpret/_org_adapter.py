"""Adapter helpers for reading B1's Org object without coupling to internal representations."""
from __future__ import annotations

from typing import Any


def _as_dict(item: Any) -> dict[str, Any]:
    if isinstance(item, dict):
        return item
    if hasattr(item, "model_dump"):
        return item.model_dump()
    if hasattr(item, "__dict__"):
        return vars(item)
    raise TypeError(f"Unsupported record type: {type(item)!r}")


def _to_mapping(collection: Any, key_field: str) -> dict[str, dict[str, Any]]:
    if collection is None:
        return {}
    if isinstance(collection, dict):
        return {str(k): _as_dict(v) for k, v in collection.items()}
    if isinstance(collection, (list, tuple)):
        out: dict[str, dict[str, Any]] = {}
        for item in collection:
            d = _as_dict(item)
            out[str(d[key_field])] = d
        return out
    raise TypeError(f"Unsupported collection type: {type(collection)!r}")


def get_work_items(org: Any) -> dict[str, dict[str, Any]]:
    """Return mapping of work_id -> work item dict."""
    raw = getattr(org, "work", None)
    if raw is None:
        raw = getattr(org, "work_items", None)
    return _to_mapping(raw, "work_id")


def get_employees(org: Any) -> dict[str, dict[str, Any]]:
    """Return mapping of employee_id -> employee dict."""
    return _to_mapping(getattr(org, "employees", None), "employee_id")


def get_decisions(org: Any) -> dict[str, dict[str, Any]]:
    """Return mapping of decision_id -> decision dict."""
    return _to_mapping(getattr(org, "decisions", None), "decision_id")


def get_dependencies(org: Any) -> list[tuple[str, str]]:
    """Return list of (dependent_work_id, prerequisite_work_id) pairs."""
    raw = getattr(org, "dependencies", None)
    if raw is None:
        raw = getattr(org, "edges", None)
    if raw is None:
        return []
    pairs: list[tuple[str, str]] = []
    for item in raw:
        if isinstance(item, tuple) and len(item) >= 2:
            pairs.append((str(item[0]), str(item[1])))
        else:
            d = _as_dict(item)
            pairs.append((str(d["dependent_work_id"]), str(d["prerequisite_work_id"])))
    return pairs
