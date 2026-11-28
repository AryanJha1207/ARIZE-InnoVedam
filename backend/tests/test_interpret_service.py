"""Tests for backend/app/interpret/service.py."""
from __future__ import annotations

import json
from pathlib import Path

from app.interpret.service import interpret_text
from tests.fixtures.workbook_data import load_mock_org


def test_all_60_workbook_decisions_resolve() -> None:
    org = load_mock_org()
    assert len(org.decisions) == 60

    for did, dec in org.decisions.items():
        res = interpret_text(dec["decision_text"], org)
        assert not res.missing, f"{did} missing fields: {res}"
        assert res.root_work_id == dec["root_work_id"], did
        assert res.program_id == dec["program_id"], did
        assert res.decision_type == dec["decision_type"], did
        if dec["reverses_id"]:
            assert res.reverses_id == dec["reverses_id"], did


def test_paraphrases_and_clarifications() -> None:
    org = load_mock_org()
    fixtures_path = Path(__file__).resolve().parent / "fixtures" / "paraphrases.json"
    cases = json.loads(fixtures_path.read_text(encoding="utf-8"))
    assert len(cases) >= 25

    resolved_or_clarified = 0
    for case in cases:
        res = interpret_text(case["text"], org)
        if case["expected_status"] == "ok":
            assert not res.missing, f"{case['id']} unexpected missing: {res}"
            assert res.decision_type == case["expected_type"], case["id"]
            assert res.program_id == case["expected_program_id"], case["id"]
            assert res.root_work_id == case["expected_root_work_id"], case["id"]
            if "expected_reverses_id" in case:
                assert res.reverses_id == case["expected_reverses_id"], case["id"]
            if "expected_visibility" in case:
                assert res.confidentiality_hint == case["expected_visibility"], case["id"]
        else:
            assert res.missing, f"{case['id']} expected missing fields"
            assert res.root_work_id is None, f"{case['id']} should not guess root_work_id"
            for m in case["expected_missing"]:
                assert m in res.missing, f"{case['id']} missing {m}"
        resolved_or_clarified += 1

    assert resolved_or_clarified / len(cases) >= 0.9


def test_interpret_never_raises_on_empty_or_garbage() -> None:
    org = load_mock_org()
    for bad in ["", "   ", "??!!@@", None]:  # type: ignore[list-item]
        res = interpret_text(bad, org)  # type: ignore[arg-type]
        assert res.missing
        assert res.root_work_id is None
