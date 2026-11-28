import pathlib, pytest
from app.core import Org, validate_org
from app.core.engine import RippleEngine
from app.core import discover_impact

XLSX = pathlib.Path(__file__).resolve().parents[2] / "data" / "PS02_Ripple_Effect.xlsx"

@pytest.fixture(scope="module")
def org(): return Org.load(XLSX)

def dec(org, i): return next(d for d in org.decisions if d["decision_id"] == i)

def test_transitive_includes_root(org):
    r = discover_impact(org, "W002")
    assert r[0].work_id == "W002" and {i.work_id for i in r} == {"W002","W003","W004","W005","W006","W009","W010"}
    assert next(i for i in r if i.work_id == "W005").path == ["W002","W010","W004","W005"]

def test_direction_not_bidirectional(org):   # W001 depends on nothing; W002's impact never reaches W001
    assert "W001" not in [i.work_id for i in discover_impact(org, "W002")]

def test_draft_triggers_nothing(org):
    e = RippleEngine(org); assert e.process(dec(org, "B009")) == [] and not e.notifications

def test_closed_traversed_not_notified(org):  # B004: W040 closed (E030), W034 downstream still notified
    e = RippleEngine(org); e.process(dec(org, "B004"))
    owners = {n["recipient_id"] for n in e.notifications.values()}
    assert "E030" not in owners and "E012" in owners
    assert "W034" in [i["work_id"] for i in e.decisions["B004"]["impact"]]

def test_distinct_owner_one_notification(org):
    e = RippleEngine(org); e.process(dec(org, "B001"))     # E006 owns W002 and W003
    n = [x for x in e.notifications.values() if x["recipient_id"] == "E006"]
    assert len(n) == 1 and set(n[0]["work_ids"]) == {"W002", "W003"}

def test_redaction_confidential_for_internal(org):
    e = RippleEngine(org); e.process(dec(org, "B008"))
    by = {n["recipient_id"]: n["content"] for n in e.notifications.values()}
    c = by["E012"]; assert c["redacted"] and c["decision_text"] is None and c["decision_type"] is None and c["decider_id"] is None
    assert "Suspend" not in c["message"] and "E030" not in c["message"] and "confidential decision" in c["message"].lower()
    assert not by["E030"]["redacted"]                      # Confidential clearance sees it

def test_idempotent_reprocessing(org):
    e = RippleEngine(org); e.process(dec(org, "B001")); n = len(e.notifications); e.process(dec(org, "B001"))
    assert len(e.notifications) == n

def test_reversal_withdraws_same_scope(org):
    e = RippleEngine(org).run_all()
    original_count, event_count = len(e.notifications), len(e.audit)
    e.run_all()
    assert len(e.notifications) == original_count and len(e.audit) == event_count
    orig = [n for n in e.notifications.values() if n["decision_id"] == "B008"]
    corr = [n for n in e.notifications.values() if n["decision_id"] == "B010"]
    assert {n["recipient_id"] for n in orig} == {n["recipient_id"] for n in corr}
    assert all(n["status"] == "Withdrawn" for n in orig)

def test_reversal_after_progress_requires_review(org):
    e = RippleEngine(org); e.process(dec(org, "B019"))
    for n in e.notifications.values(): n["status"] = "InProgress"
    e.process(dec(org, "B020"))
    assert all(n["status"] == "ReviewRequired" for n in e.notifications.values() if n["kind"] == "action")

def test_cycle_safe():
    org = Org({}, {"A": dict(owner_id="x", status="Open"), "B": dict(owner_id="y", status="Open")}, {"A": ["B"], "B": ["A"]}, [])
    assert [i.work_id for i in discover_impact(org, "A")] == ["A", "B"]

def test_dangling_reference_is_reported_by_validation(tmp_path):
    import pandas as pd
    f = tmp_path / "x.xlsx"
    with pd.ExcelWriter(f) as w:
        pd.DataFrame({"employee_id": ["E1"]}).to_excel(w, sheet_name="Employees", index=False)
        pd.DataFrame({"work_id": ["W1"]}).to_excel(w, sheet_name="Work_Items", index=False)
        pd.DataFrame({"dependent_work_id": ["W9"], "prerequisite_work_id": ["W1"], "relationship": ["requires"]}).to_excel(w, sheet_name="Dependencies", index=False)
        pd.DataFrame({"decision_id": ["B1"], "timestamp": ["2026-01-01"]}).to_excel(w, sheet_name="Decisions", index=False)
    loaded = Org.load(f)
    issues = validate_org(loaded)
    assert any(issue.code == "missing_dependent" and "W9" in (issue.ref or "") for issue in issues)



def test_plan_reversal_pure(org):
    from app.core import plan_reversal, NotifLite, discover_impact
    imp = discover_impact(org, "W080")
    ns = [NotifLite("N1", "E012", "Pending", ["W074"]), NotifLite("N2", "E030", "InProgress", ["W080"])]
    p = plan_reversal("Approved", imp, ns)
    assert p.status_updates == [("N1", "Pending", "Withdrawn"), ("N2", "InProgress", "ReviewRequired")]
    assert [c[0] for c in p.corrections] == ["E012", "E030"]
    assert plan_reversal("Draft", imp, ns).review_reason
