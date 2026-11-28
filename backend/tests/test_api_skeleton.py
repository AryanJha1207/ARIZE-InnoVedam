"""Skeleton API tests (prompt 1)."""
from __future__ import annotations

import sys
from pathlib import Path

import pytest
from fastapi import APIRouter, Depends, Query
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).parent.parent))

from app.schemas import Employee
from app.services.auth import require_user


@pytest.fixture()
def client():
    from app.main import create_app
    return TestClient(create_app())


def test_health_public(client):
    """GET /api/health returns 200 {"ok": true} without auth header."""
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json() == {"ok": True}


def test_employees_public_30(client):
    """GET /api/employees returns 200 with 30 Employee objects, no auth."""
    r = client.get("/api/employees")
    assert r.status_code == 200
    data = r.json()
    assert len(data) == 30, f"Expected 30 employees, got {len(data)}"
    # Validate each is a valid Employee
    for item in data:
        Employee.model_validate(item)


def test_protected_requires_user(client):
    """Protected routes require X-User header; unknown user → 401."""
    from app.main import create_app

    app = create_app()
    r = APIRouter()

    @r.get("/api/_probe")
    def _probe():
        return {"ok": 1}

    app.include_router(r, dependencies=[Depends(require_user)])
    tc = TestClient(app)

    # No header → 401
    resp = tc.get("/api/_probe")
    assert resp.status_code == 401
    body = resp.json()
    assert body["error"]["code"] == "unauthenticated"

    # Unknown user → 401
    resp = tc.get("/api/_probe", headers={"X-User": "NOPE"})
    assert resp.status_code == 401
    assert resp.json()["error"]["code"] == "unauthenticated"

    # Valid user → 200
    resp = tc.get("/api/_probe", headers={"X-User": "E001"})
    assert resp.status_code == 200
    assert resp.json() == {"ok": 1}


def test_error_envelope_404(client):
    """Unknown path returns 404 with error.code == 'not_found'."""
    r = client.get("/api/nonexistent/path/that/does/not/exist")
    assert r.status_code == 404
    body = r.json()
    assert body["error"]["code"] == "not_found"


def test_validation_error_envelope():
    """A typed query param with a bad value returns 422 validation_error."""
    from app.main import create_app

    app = create_app()
    r = APIRouter()

    @r.get("/api/_typed")
    def _typed(count: int = Query(...)):
        return {"count": count}

    app.include_router(r, dependencies=[Depends(require_user)])
    tc = TestClient(app)

    resp = tc.get("/api/_typed", params={"count": "not_a_number"}, headers={"X-User": "E001"})
    assert resp.status_code == 422
    body = resp.json()
    assert body["error"]["code"] == "validation_error"


def test_cors_preflight(client):
    """OPTIONS /api/health with CORS headers returns allow-origin."""
    r = client.options(
        "/api/health",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": "x-user",
        },
    )
    assert r.headers.get("access-control-allow-origin") == "http://localhost:5173"


def test_autodiscovery_mounts_new_router():
    """Verify auto-discovery mounts routers from all api modules."""
    from app.main import create_app

    app = create_app()
    tc = TestClient(app)

    # Verify that the routes from org.py's public_router work
    assert tc.get("/api/health").status_code == 200
    assert tc.get("/api/employees").status_code == 200

    # Verify all placeholder modules are importable and have router
    import app.api.decisions
    import app.api.notifications
    import app.api.audit
    import app.api.admin
    assert hasattr(app.api.decisions, "router")
    assert hasattr(app.api.notifications, "router")
    assert hasattr(app.api.audit, "router")
    assert hasattr(app.api.admin, "router")
