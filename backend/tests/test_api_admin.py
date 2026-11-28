"""Tests for replay, reset, org summary, dashboard, program graph, and benchmark endpoint (Prompt 7)."""
from __future__ import annotations

import json
from pathlib import Path
import pytest
from fastapi.testclient import TestClient

from app import repo
from app.db import connect
from app.schemas import BenchmarkResult


@pytest.fixture(autouse=True)
def setup_db(db_client):
    """Ensure database has imported workbook data."""
    db_client.post("/api/import", headers={"X-User": "E001"})


def test_replay_all_numbers(db_client, db_env):
    """Import -> replay all -> {'processed': 54, 'held_drafts': 6}.

    Second call is identical; DB notification/audit counts unchanged.
    """
    r1 = db_client.post("/api/replay", headers={"X-User": "E001"}, json={"split": "all"})
    assert r1.status_code == 200
    d1 = r1.json()
    assert d1["processed"] == 54
    assert d1["held_drafts"] == 6

    conn = connect(str(db_env))
    c_notifs1 = len(repo.list_notifications(conn))
    c_audit1 = len(repo.list_audit(conn))
    conn.close()

    r2 = db_client.post("/api/replay", headers={"X-User": "E001"}, json={"split": "all"})
    assert r2.status_code == 200
    d2 = r2.json()
    assert d2 == d1

    conn = connect(str(db_env))
    c_notifs2 = len(repo.list_notifications(conn))
    c_audit2 = len(repo.list_audit(conn))
    conn.close()

    assert c_notifs1 == c_notifs2
    assert c_audit1 == c_audit2


def test_replay_dev_and_holdout_partition(db_client, db_env):
    """Counts of dev + holdout == 54/6 totals; reversal chains stay inside one split."""
    # Reset first to clean state
    db_client.post("/api/reset", headers={"X-User": "E001"})

    r_dev = db_client.post("/api/replay", headers={"X-User": "E001"}, json={"split": "dev"})
    assert r_dev.status_code == 200
    d_dev = r_dev.json()

    r_hold = db_client.post("/api/replay", headers={"X-User": "E001"}, json={"split": "holdout"})
    assert r_hold.status_code == 200
    d_hold = r_hold.json()

    assert d_dev["processed"] + d_hold["processed"] == 54
    assert d_dev["held_drafts"] + d_hold["held_drafts"] == 6

    # Verify each processed Reverse has its target processed
    conn = connect(str(db_env))
    reversals = [d for d in repo.list_decisions(conn) if d.get("decision_type") == "Reverse" and d.get("processed")]
    for rev in reversals:
        target = repo.get_decision(conn, rev["reverses_id"])
        assert target is not None
        assert target["processed"] == 1
    conn.close()


def test_replay_order(db_client, db_env):
    """Processed decisions' first approved/impact_computed audit seq is ascending by decision timestamp."""
    db_client.post("/api/replay", headers={"X-User": "E001"}, json={"split": "all"})

    conn = connect(str(db_env))
    audits = repo.list_audit(conn)
    # Filter by impact_computed
    impact_audits = [a for a in audits if a["event"] == "impact_computed"]
    decision_map = {d["decision_id"]: d for d in repo.list_decisions(conn)}
    timestamps = [decision_map[a["decision_id"]]["timestamp"] for a in impact_audits]
    conn.close()

    assert timestamps == sorted(timestamps)


def test_reset_restores(db_client, db_env):
    """Replay -> create UI draft -> reset -> UI decision gone,

    workbook decisions back to imported status with processed=0,
    notifications 0, audit 0, org intact; replay again works.
    """
    db_client.post("/api/replay", headers={"X-User": "E001"}, json={"split": "all"})

    # Create UI draft
    draft_payload = {
        "text": "Budget revision: Build for program 01; apply new operational guidelines.",
        "program_id": "P001",
        "root_work_id": "W002",
        "decision_type": "Budget revision",
        "visibility": "Internal",
    }
    r_create = db_client.post("/api/decisions", json=draft_payload, headers={"X-User": "E006"})
    assert r_create.status_code == 201
    ui_id = r_create.json()["decision_id"]

    # Reset
    r_reset = db_client.post("/api/reset", headers={"X-User": "E001"})
    assert r_reset.status_code == 200
    assert r_reset.json() == {"ok": True}

    # UI decision 404
    r_get_ui = db_client.get(f"/api/decisions/{ui_id}", headers={"X-User": "E006"})
    assert r_get_ui.status_code == 404

    # Check DB state
    conn = connect(str(db_env))
    notifs = repo.list_notifications(conn)
    audits = repo.list_audit(conn)
    reviews = repo.list_reviews(conn)
    assert len(notifs) == 0
    assert len(audits) == 0
    assert len(reviews) == 0

    # Workbook decisions are processed=0
    wb_decisions = repo.list_decisions(conn)
    assert len(wb_decisions) == 60
    assert all(d["processed"] == 0 for d in wb_decisions)
    conn.close()

    # Replay again works cleanly
    r_replay2 = db_client.post("/api/replay", headers={"X-User": "E001"}, json={"split": "all"})
    assert r_replay2.status_code == 200
    assert r_replay2.json() == {"processed": 54, "held_drafts": 6}


def test_dashboard_matches_fixture_after_full_replay(db_client, db_env):
    """Dashboard equals dashboard.json fixture after full replay."""
    db_client.post("/api/replay", headers={"X-User": "E001"}, json={"split": "all"})

    r = db_client.get("/api/dashboard", headers={"X-User": "E001"})
    assert r.status_code == 200
    data = r.json()

    fixture_path = Path(__file__).resolve().parents[2] / "contracts" / "fixtures" / "dashboard.json"
    expected = json.loads(fixture_path.read_text())
    assert data == expected


def test_org_summary_matches_fixture(db_client, db_env):
    """Org summary equals org_summary.json fixture."""
    r = db_client.get("/api/org/summary", headers={"X-User": "E001"})
    assert r.status_code == 200
    data = r.json()

    fixture_path = Path(__file__).resolve().parents[2] / "contracts" / "fixtures" / "org_summary.json"
    expected = json.loads(fixture_path.read_text())
    assert data == expected


def test_graph_p008_matches_fixture_shape_for_E012(db_client, db_env):
    """Compare node/edge sets and restricted flags with fixture graph_P008_as_E012.json."""
    r = db_client.get("/api/programs/P008/graph", headers={"X-User": "E012"})
    assert r.status_code == 200
    data = r.json()

    fixture_path = Path(__file__).resolve().parents[2] / "contracts" / "fixtures" / "graph_P008_as_E012.json"
    expected = json.loads(fixture_path.read_text())

    data_nodes = {n["id"]: n for n in data["nodes"]}
    # The internal viewer must not receive confidential node IDs or metadata.
    exp_nodes = {n["id"]: n for n in expected["nodes"] if n["visibility"] != "Confidential"}
    assert set(data_nodes) == set(exp_nodes)

    for nid, exp_n in exp_nodes.items():
        assert nid in data_nodes
        act_n = data_nodes[nid]
        assert act_n["status"] == exp_n["status"]
        assert act_n["team"] == exp_n["team"]
        assert act_n["visibility"] == exp_n["visibility"]

    # Edges direction check: prerequisite -> dependent
    data_edges = {(e["source"], e["target"]) for e in data["edges"]}
    exp_edges = {
        (e["source"], e["target"])
        for e in expected["edges"]
        if e["source"] in exp_nodes and e["target"] in exp_nodes
    }
    assert data_edges == exp_edges


def test_graph_restricted_nodes(db_client, db_env):
    """Internal viewers receive no confidential graph node metadata."""
    r_int = db_client.get("/api/programs/P008/graph", headers={"X-User": "E012"})
    assert r_int.status_code == 200
    int_graph = r_int.json()
    int_nodes = {n["id"]: n for n in int_graph["nodes"]}
    assert "W080" not in int_nodes
    assert "W077" not in int_nodes
    assert all(e["source"] not in {"W080", "W077"} and e["target"] not in {"W080", "W077"} for e in int_graph["edges"])

    # E030 is Confidential clearance
    r_conf = db_client.get("/api/programs/P008/graph", headers={"X-User": "E030"})
    assert r_conf.status_code == 200
    conf_nodes = {n["id"]: n for n in r_conf.json()["nodes"]}
    assert "[Restricted]" not in conf_nodes["W080"]["label"]
    assert "[Restricted]" not in conf_nodes["W077"]["label"]


def test_graph_unknown_program_404(db_client, db_env):
    """Unknown program returns 404."""
    r = db_client.get("/api/programs/P999/graph", headers={"X-User": "E001"})
    assert r.status_code == 404
    assert r.json()["error"]["code"] == "not_found"


def test_benchmark_dev_route_returns_result(db_client, db_env):
    """The API runs only the requested development split and returns its schema."""
    r = db_client.post("/api/benchmark/run", headers={"X-User": "E001"}, json={"split": "dev"})
    assert r.status_code == 200
    result = BenchmarkResult.model_validate(r.json())
    assert result.total_decisions == 48
    assert result.f1 == 1.0
