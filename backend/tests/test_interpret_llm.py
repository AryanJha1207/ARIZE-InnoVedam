"""Tests for Gemini LLM adapter, polish/explain fallbacks, interpretation fallback, and ai router."""
from __future__ import annotations

from types import SimpleNamespace

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.api import ai as ai_router
from app.interpret._compat import (
    DecisionDetail,
    ItemRef,
    NotificationContent,
)
from app.interpret.service import interpret_text
from app.llm import adapter as adapter_mod
from app.llm import explain as explain_mod
from app.llm import polish as polish_mod
from app.schemas import ImpactItem
from tests.fixtures.workbook_data import load_mock_org


class FakeAPIError(Exception):
    def __init__(self, code: int, payload: dict):
        self.code = code
        super().__init__(payload)


genai_errors = SimpleNamespace(APIError=FakeAPIError)


def _sample_redacted_content() -> NotificationContent:
    return NotificationContent(
        redacted=True,
        your_items=[
            ItemRef(
                work_id="W074",
                deliverable="Launch assets",
                program_id="P008",
                due_date="2026-10-02",
            )
        ],
        decision_type=None,
        decision_text=None,
        decider_id=None,
        safe_context="A confidential decision affects the work items listed. Review them with your manager.",
        message=(
            "A decision affects your work. Please review and act. "
            "Items: W074 Launch assets (due 2026-10-02). "
            "A confidential decision affects the work items listed. Review them with your manager."
        ),
    )


def _patch_gemini_client(monkeypatch, side_effect_or_fn):
    calls: list[dict] = []

    class FakeModels:
        def generate_content(self, **kwargs):
            calls.append(kwargs)
            return side_effect_or_fn(calls, **kwargs)

    class FakeClient:
        def __init__(self, **kwargs):
            self.init_kwargs = kwargs
            self.models = FakeModels()

    sdk = (
        SimpleNamespace(Client=FakeClient),
        genai_errors,
        SimpleNamespace(
            HttpOptions=lambda **kwargs: SimpleNamespace(**kwargs),
            GenerateContentConfig=lambda **kwargs: SimpleNamespace(**kwargs),
        ),
    )
    monkeypatch.setattr(adapter_mod, "_load_gemini_sdk", lambda: sdk)
    return calls


def test_gemini_disabled_missing_key_and_unsupported_provider(monkeypatch) -> None:
    calls = _patch_gemini_client(monkeypatch, lambda _c, **_k: SimpleNamespace(text="ok"))

    monkeypatch.setenv("LLM_ENABLED", "0")
    monkeypatch.setenv("LLM_PROVIDER", "gemini")
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    assert adapter_mod.call_llm_text("hi") is None
    assert adapter_mod.call_llm_json("hi") is None

    monkeypatch.setenv("LLM_ENABLED", "1")
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("LLM_API_KEY", raising=False)
    assert adapter_mod.call_llm_text("hi") is None

    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    monkeypatch.setenv("LLM_PROVIDER", "openai")
    assert adapter_mod.call_llm_text("hi") is None
    assert calls == []


def test_gemini_sdk_is_optional(monkeypatch) -> None:
    monkeypatch.setenv("LLM_ENABLED", "1")
    monkeypatch.setenv("LLM_PROVIDER", "gemini")
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    monkeypatch.setattr(adapter_mod, "_load_gemini_sdk", lambda: None)
    assert adapter_mod.call_llm_text("offline") is None


def test_gemini_provider_text_and_json_success(monkeypatch) -> None:
    monkeypatch.setenv("LLM_ENABLED", "1")
    monkeypatch.setenv("LLM_PROVIDER", "gemini")
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    monkeypatch.delenv("LLM_MODEL", raising=False)

    calls = _patch_gemini_client(
        monkeypatch,
        lambda _c, **_k: SimpleNamespace(text="  Clear notification text.  "),
    )
    assert adapter_mod.call_llm_text("prompt") == "Clear notification text."
    assert len(calls) == 1
    assert calls[0]["model"] == "gemini-3.8-flash"

    monkeypatch.setenv("LLM_MODEL", "gemini-2.5-flash")
    calls2 = _patch_gemini_client(
        monkeypatch,
        lambda _c, **_k: SimpleNamespace(text='{"decision_type": "Reschedule", "program_id": "P008"}'),
    )
    parsed = adapter_mod.call_llm_json("prompt")
    assert parsed == {"decision_type": "Reschedule", "program_id": "P008"}
    assert calls2[0]["model"] == "gemini-2.5-flash"
    assert calls2[0]["config"].response_mime_type == "application/json"


def test_gemini_malformed_json_and_empty_response(monkeypatch) -> None:
    monkeypatch.setenv("LLM_ENABLED", "1")
    monkeypatch.setenv("LLM_PROVIDER", "gemini")
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")

    _patch_gemini_client(monkeypatch, lambda _c, **_k: SimpleNamespace(text="{not valid json"))
    assert adapter_mod.call_llm_json("prompt") is None

    _patch_gemini_client(monkeypatch, lambda _c, **_k: SimpleNamespace(text='["a", "b"]'))
    assert adapter_mod.call_llm_json("prompt") is None

    _patch_gemini_client(monkeypatch, lambda _c, **_k: SimpleNamespace(text="   "))
    assert adapter_mod.call_llm_text("prompt") is None

    def _blocked(_c, **_k):
        class BlockedResp:
            @property
            def text(self):
                raise ValueError("Response blocked by safety")

        return BlockedResp()

    _patch_gemini_client(monkeypatch, _blocked)
    assert adapter_mod.call_llm_text("prompt") is None


def test_gemini_auth_rate_limit_and_timeout_retries(monkeypatch) -> None:
    monkeypatch.setenv("LLM_ENABLED", "1")
    monkeypatch.setenv("LLM_PROVIDER", "gemini")
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")

    auth_calls = _patch_gemini_client(
        monkeypatch,
        lambda _c, **_k: (_ for _ in ()).throw(
            genai_errors.APIError(401, {"error": {"message": "API_KEY_INVALID"}})
        ),
    )
    assert adapter_mod.call_llm_text("prompt") is None
    assert len(auth_calls) == 1

    rl_calls = _patch_gemini_client(
        monkeypatch,
        lambda _c, **_k: (_ for _ in ()).throw(
            genai_errors.APIError(429, {"error": {"message": "RESOURCE_EXHAUSTED"}})
        ),
    )
    assert adapter_mod.call_llm_text("prompt") is None
    assert len(rl_calls) == 2

    def _flaky_timeout(calls, **_k):
        if len(calls) == 1:
            raise TimeoutError("timed out")
        return SimpleNamespace(text="recovered")

    to_calls = _patch_gemini_client(monkeypatch, _flaky_timeout)
    assert adapter_mod.call_llm_text("prompt", timeout=2.5) == "recovered"
    assert len(to_calls) == 2


def test_polish_offline_fallback_and_postcheck(monkeypatch) -> None:
    content = _sample_redacted_content()
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("LLM_API_KEY", raising=False)
    monkeypatch.setenv("LLM_ENABLED", "0")
    assert polish_mod.polish_message(content) == content.message

    # Also accepts dict input as passed by B2's services/messaging.py
    assert polish_mod.polish_message({"redacted": True, "safe_context": "Safe.", "your_items": []}) == "Safe."

    monkeypatch.setattr(
        polish_mod,
        "call_llm_text",
        lambda _prompt: "Please check W074 and also W080 immediately.",
    )
    assert polish_mod.polish_message(content) == content.message

    monkeypatch.setattr(
        polish_mod,
        "call_llm_text",
        lambda _prompt: "A suspend decision affects W074.",
    )
    assert polish_mod.polish_message(content) == content.message

    monkeypatch.setattr(
        polish_mod,
        "call_llm_text",
        lambda _prompt: "W074 is critical and overdue.",
    )
    assert polish_mod.polish_message(content) == content.message

    clean = "Action needed on W074 (Launch assets): review with your manager."
    monkeypatch.setattr(polish_mod, "call_llm_text", lambda _prompt: clean)
    assert polish_mod.polish_message(content) == clean

    # B2 passes the shared notification shape (`items`), not B1's internal
    # `your_items` shape. Polishing must preserve every recipient work item.
    shared_shape = {
        "redacted": True,
        "items": [item.model_dump() for item in content.your_items],
        "message": content.message,
    }
    monkeypatch.setattr(
        polish_mod,
        "call_llm_text",
        lambda _prompt: "Action needed. Please review with your manager.",
    )
    assert polish_mod.polish_message(shared_shape) == content.message


def test_explain_offline_template_full_and_restricted(monkeypatch) -> None:
    monkeypatch.setenv("LLM_ENABLED", "0")
    restricted_detail = DecisionDetail(
        decision_id="B008",
        timestamp="2026-09-22 11:00:00",
        program_id="P008",
        root_work_id="REDACTED",
        decider_id="REDACTED",
        decision_type="Other",
        status="Reversed",
        visibility="Confidential",
        reverses_id=None,
        decision_text="Confidential decision",
        impacts=[
            ImpactItem(
                work_id="W074",
                depth=1,
                kind="direct",
                via_work_id=None,
                path=["W074"],
                owner_id="E012",
                work_status="Open",
                notify_owner=True,
                reason="Affected by a confidential decision",
            )
        ],
        excluded=[],
        recipients=["E012"],
        notifications=[],
    )
    resp = explain_mod.explain_impact_with_source(restricted_detail)
    assert resp.decision_id == "B008"
    assert resp.affected_items_count == 1
    assert resp.recipients_count == 1
    assert "W074" in resp.summary
    assert "Suspend" not in resp.summary
    assert "W080" not in resp.summary
    assert explain_mod.explain_impact(restricted_detail) == resp.summary

    # Restricted summaries stay on the filtered deterministic data even when
    # the provider is enabled and would otherwise invent hidden details.
    monkeypatch.setenv("LLM_ENABLED", "1")
    monkeypatch.setattr(
        explain_mod,
        "call_llm_text",
        lambda _prompt: "A Suspend decision affects W080 and W074.",
    )
    restricted = explain_mod.explain_impact_with_source(restricted_detail)
    assert "Suspend" not in restricted.summary
    assert "W080" not in restricted.summary


def test_explain_rejects_model_added_ids(monkeypatch) -> None:
    detail = DecisionDetail(
        decision_id="D123",
        timestamp="2026-10-01T00:00:00",
        program_id="P008",
        root_work_id="W074",
        decider_id="E030",
        decision_type="Reschedule",
        status="Approved",
        visibility="Internal",
        decision_text="Move the launch assets",
        impacts=[
            ImpactItem(
                work_id="W074",
                depth=0,
                kind="root",
                path=["W074"],
                owner_id="E012",
                work_status="Open",
                notify_owner=True,
                reason="Root item",
            )
        ],
    )
    monkeypatch.setattr(
        explain_mod,
        "call_llm_text",
        lambda _prompt: "Decision D123 also affects W999.",
    )
    result = explain_mod.explain_impact_with_source(detail)
    assert "W999" not in result.summary


def test_ai_router_explain_uses_filtered_service_detail(monkeypatch) -> None:
    app = FastAPI()
    app.include_router(ai_router.router)
    client = TestClient(app)
    seen: list[tuple[str, str]] = []

    detail = DecisionDetail(
        decision_id="B008",
        timestamp="2026-09-22 11:00:00",
        program_id="P008",
        root_work_id="REDACTED",
        decider_id="REDACTED",
        decision_type="Other",
        status="Reversed",
        visibility="Confidential",
        decision_text="Confidential decision",
        impacts=[],
    )

    def get_detail(decision_id: str, viewer_id: str):
        seen.append((decision_id, viewer_id))
        return detail

    monkeypatch.setattr("app.services.decisions.get_decision_detail", get_detail)
    unauth = client.post("/api/decisions/B008/explain")
    assert unauth.status_code == 401
    response = client.post(
        "/api/decisions/B008/explain", headers={"X-User": "E012"}
    )
    assert response.status_code == 200
    assert response.json()["decision_id"] == "B008"
    assert seen == [("B008", "E012")]


def test_ai_router_explain_propagates_unknown_decision(monkeypatch) -> None:
    from fastapi.responses import JSONResponse

    from app.services.errors import ApiError

    app = FastAPI()
    app.include_router(ai_router.router)

    @app.exception_handler(ApiError)
    async def handle_api_error(_request, exc: ApiError):
        return JSONResponse({"error": exc.code}, status_code=exc.status)

    def missing_detail(_decision_id: str, _viewer_id: str):
        raise ApiError(404, "not_found", "No such decision")

    monkeypatch.setattr("app.services.decisions.get_decision_detail", missing_detail)
    response = TestClient(app).post(
        "/api/decisions/UNKNOWN/explain", headers={"X-User": "E012"}
    )
    assert response.status_code == 404
    assert response.json() == {"error": "not_found"}


def test_ai_router_is_in_main_auto_discovery_package() -> None:
    import pkgutil

    from app import api as api_package

    assert "ai" in {module.name for module in pkgutil.iter_modules(api_package.__path__)}


def test_interpret_llm_fallback_validation(monkeypatch) -> None:
    org = load_mock_org()
    monkeypatch.setenv("LLM_ENABLED", "1")
    monkeypatch.setenv("LLM_PROVIDER", "gemini")
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")

    monkeypatch.setattr(
        adapter_mod,
        "call_llm_json",
        lambda _p: {
            "decision_type": "Reschedule",
            "program_id": "P008",
            "deliverable": "Launch assets",
            "reverses_id": None,
            "instruction": "shift by 3 days",
        },
    )
    ok = interpret_text("Move the marketing rollout for team 8", org)
    assert not ok.missing
    assert ok.root_work_id == "W074"

    monkeypatch.setattr(
        adapter_mod,
        "call_llm_json",
        lambda _p: {
            "decision_type": "InventedType",
            "program_id": "P008",
            "deliverable": "Launch assets",
        },
    )
    bad = interpret_text("Move the marketing rollout for team 8", org)
    assert bad.missing
    assert bad.root_work_id is None

    # A model-suggested reversal target must exist in this organization.
    monkeypatch.setattr(
        adapter_mod,
        "call_llm_json",
        lambda _p: {
            "decision_type": "Reverse",
            "program_id": "P008",
            "deliverable": "Launch assets",
            "reverses_id": "D999",
            "instruction": "reverse it",
        },
    )
    invalid_reverse = interpret_text("Please handle this", org)
    assert invalid_reverse.missing
    assert invalid_reverse.root_work_id is None


def test_interpret_non_string_input_returns_clarification() -> None:
    org = load_mock_org()
    result = interpret_text(["approve", "P008"], org)  # type: ignore[arg-type]
    assert result.missing
    assert result.root_work_id is None


def test_ai_router_interpret_endpoint(monkeypatch) -> None:
    org = load_mock_org()
    monkeypatch.setattr(ai_router, "_get_active_org", lambda: org)

    app = FastAPI()
    app.include_router(ai_router.router)
    client = TestClient(app)

    unauth = client.post(
        "/api/decisions/interpret",
        json={"text": "Postpone Launch assets for program 08"},
    )
    assert unauth.status_code == 401

    ok = client.post(
        "/api/decisions/interpret",
        headers={"X-User": "E030"},
        json={"text": "Suspend: Security review for program 08; move milestone by 5 working days."},
    )
    assert ok.status_code == 200
    body = ok.json()
    assert body["missing"] == []
    assert body["root_work_id"] == "W080"
    assert body["program_id"] == "P008"
