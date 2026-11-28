"""Benchmark runner comparing engine outputs against the independent rules oracle."""
from __future__ import annotations

import argparse
from typing import Any, Literal

from app.benchmark.oracle import OracleDecisionOutcome, compute_expected_outcomes
from app.interpret._compat import BenchmarkResult
from app.interpret._org_adapter import get_decisions
from app.split import compute_split, load_split


def _set_score(pred: set[str], gold: set[str]) -> dict[str, float]:
    if not pred and not gold:
        return {"precision": 1.0, "recall": 1.0, "f1": 1.0}
    if not pred or not gold:
        return {"precision": 0.0, "recall": 0.0, "f1": 0.0}
    tp = len(pred & gold)
    precision = tp / len(pred)
    recall = tp / len(gold)
    f1 = (2 * precision * recall / (precision + recall)) if (precision + recall) else 0.0
    return {
        "precision": round(precision, 4),
        "recall": round(recall, 4),
        "f1": round(f1, 4),
    }


def evaluate_outcomes(
    predicted: dict[str, OracleDecisionOutcome],
    expected: dict[str, OracleDecisionOutcome],
    split: Literal["dev", "holdout", "all"],
) -> BenchmarkResult:
    """Score predicted decision outcomes against oracle expectations."""
    decision_ids = sorted(expected.keys())
    work_p: list[float] = []
    work_r: list[float] = []
    work_f1: list[float] = []
    rec_p: list[float] = []
    rec_r: list[float] = []
    rec_f1: list[float] = []

    redaction_total = 0
    redaction_ok = 0
    status_total = 0
    status_ok = 0
    failures: list[str] = []

    for did in decision_ids:
        exp = expected[did]
        pred = predicted.get(did, OracleDecisionOutcome(decision_id=did, status="Missing"))

        ws = _set_score(pred.affected_work, exp.affected_work)
        rs = _set_score(pred.recipients, exp.recipients)
        work_p.append(ws["precision"])
        work_r.append(ws["recall"])
        work_f1.append(ws["f1"])
        rec_p.append(rs["precision"])
        rec_r.append(rs["recall"])
        rec_f1.append(rs["f1"])

        if ws["f1"] < 1.0:
            failures.append(
                f"{did}: affected_work mismatch (pred={sorted(pred.affected_work)}, exp={sorted(exp.affected_work)})"
            )
        if rs["f1"] < 1.0:
            failures.append(
                f"{did}: recipients mismatch (pred={sorted(pred.recipients)}, exp={sorted(exp.recipients)})"
            )

        for r, exp_red in exp.redacted_by_recipient.items():
            redaction_total += 1
            if pred.redacted_by_recipient.get(r) == exp_red:
                redaction_ok += 1
            else:
                failures.append(f"{did}/{r}: redaction mismatch")

        for r, exp_st in exp.action_status_by_recipient.items():
            status_total += 1
            if pred.action_status_by_recipient.get(r) == exp_st:
                status_ok += 1
            else:
                failures.append(
                    f"{did}/{r}: status mismatch (pred={pred.action_status_by_recipient.get(r)}, exp={exp_st})"
                )

    n = len(decision_ids) or 1
    avg_rec_p = round(sum(rec_p) / n, 4)
    avg_rec_r = round(sum(rec_r) / n, 4)
    avg_rec_f1 = round(sum(rec_f1) / n, 4)
    red_acc = round(redaction_ok / redaction_total, 4) if redaction_total else 1.0
    status_acc = round(status_ok / status_total, 4) if status_total else 1.0

    return BenchmarkResult(
        total_decisions=len(decision_ids),
        precision=avg_rec_p,
        recall=avg_rec_r,
        f1=avg_rec_f1,
        redaction_accuracy=red_acc,
        details={
            "split": split,
            "affected_work": {
                "precision": round(sum(work_p) / n, 4),
                "recall": round(sum(work_r) / n, 4),
                "f1": round(sum(work_f1) / n, 4),
            },
            "recipients": {
                "precision": avg_rec_p,
                "recall": avg_rec_r,
                "f1": avg_rec_f1,
            },
            "action_status_correct": status_acc,
            "failures": failures,
        },
    )


def _select_split_ids(split: Literal["dev", "holdout", "all"], org: Any) -> list[str]:
    all_decisions = get_decisions(org)
    if split == "all":
        return sorted(all_decisions.keys())
    try:
        split_data = load_split()
    except FileNotFoundError:
        from app.interpret._org_adapter import get_dependencies, get_work_items

        split_data = compute_split(
            list(all_decisions.values()),
            get_work_items(org),
            get_dependencies(org),
        )
    return list(split_data[split])


def _extract_engine_outcomes(engine: Any, decision_ids: list[str]) -> dict[str, OracleDecisionOutcome]:
    """Adapt B1's RippleEngine state into OracleDecisionOutcome objects."""
    outcomes: dict[str, OracleDecisionOutcome] = {}
    impacts_map = getattr(engine, "impacts", {}) or {}
    notifs = getattr(engine, "notifications", []) or []

    notifs_by_dec: dict[str, list[Any]] = {}
    for n in notifs:
        did = n["decision_id"] if isinstance(n, dict) else n.decision_id
        notifs_by_dec.setdefault(did, []).append(n)

    for did in decision_ids:
        raw_impacts = impacts_map.get(did, [])
        affected = {
            (i["work_id"] if isinstance(i, dict) else i.work_id) for i in raw_impacts
        }
        dec_notifs = notifs_by_dec.get(did, [])
        recipients: set[str] = set()
        redacted_map: dict[str, bool] = {}
        status_map: dict[str, str] = {}
        for n in dec_notifs:
            rec = n["recipient_id"] if isinstance(n, dict) else n.recipient_id
            st = n["status"] if isinstance(n, dict) else n.status
            content = n["content"] if isinstance(n, dict) else n.content
            red = content["redacted"] if isinstance(content, dict) else content.redacted
            recipients.add(rec)
            redacted_map[rec] = bool(red)
            status_map[rec] = str(st)

        outcomes[did] = OracleDecisionOutcome(
            decision_id=did,
            status="Evaluated",
            affected_work=affected,
            recipients=recipients,
            redacted_by_recipient=redacted_map,
            action_status_by_recipient=status_map,
        )
    return outcomes


def run_benchmark(
    split: Literal["dev", "holdout", "all"],
    org: Any,
) -> BenchmarkResult:
    """Run RippleEngine sequentially on org and score against the independent oracle."""
    from app.engine import RippleEngine

    target_ids = _select_split_ids(split, org)
    engine = RippleEngine(org).run_all()
    predicted = _extract_engine_outcomes(engine, target_ids)
    expected = compute_expected_outcomes(org, target_ids)
    return evaluate_outcomes(predicted, expected, split=split)


def main() -> None:
    parser = argparse.ArgumentParser(description="Run Ripple Intelligence benchmark.")
    parser.add_argument("--split", choices=["dev", "holdout", "all"], default="dev")
    args = parser.parse_args()

    from app.core.ingest import Org

    org = Org.load("../data/PS02_Ripple_Effect.xlsx")
    result = run_benchmark(args.split, org)
    print(result.model_dump_json(indent=2))


if __name__ == "__main__":
    main()
