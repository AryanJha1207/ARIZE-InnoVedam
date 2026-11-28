# Ripple Intelligence — Assumptions & Ambiguities Resolution

This document records the official resolution for all domain ambiguities (A1–A9) and design questions (Q1–Q6), cross-referenced with verifying automated tests.

---

## 1. Domain Ambiguities (A1–A9)

| # | Ambiguity | Problem & Resolution | Verification Test |
|---|---|---|---|
| **A1** | **Notify decider if owner?** | In all 60 decisions the decider owns the root work item. Strict R3 specifies distinct owners of open affected items receive notifications. **Resolution:** Follow R3 literally: root is included, and its owner is notified if open. | `test_api_golden.py::test_golden_headline_numbers`, `test_engine.py::test_approved_decision_produces_notifications` |
| **A2** | **Closed root work items** | Decisions B028 and B031 target root items that are Closed. **Resolution:** Follow R3 literally: closed root is traversed to discover downstream dependents, but the owner of the closed root is not notified for that item. | `test_api_lifecycle.py::test_closed_root_pass_through`, `test_engine.py::test_closed_item_traversed_not_notified` |
| **A3** | **Safe action context (R4)** | What should an un-cleared employee see when notified of a Confidential decision? **Resolution:** Redacted message lists own work items (ID, deliverable, program, due date) + safe generic instruction ("A confidential decision affects the work items listed. Review them with your manager."). No decision type, text, decider, or peer items. | `test_api_leaks.py::test_exhaustive_leak_sweep`, `test_api_visibility.py` |
| **A4** | **Reversal recipient scope (R5)** | Who receives correction notifications upon reversal? **Resolution:** Exactly the same recipient set as the original decision (owners of open affected items at original decision time), including recipients whose actions remained Pending. | `test_api_reversal.py::test_reversal_parity_with_engine`, `test_api_golden.py::test_reversal_parity` |
| **A5** | **Redaction on reversal** | Which visibility determines redaction of reversal correction notifications? **Resolution:** The reversal's own visibility (which matches the target decision in all workbook cases). | `test_api_reversal.py::test_reversal_visibility_redaction` |
| **A6** | **Work item status snapshot** | Does work item status change over time or stay static? **Resolution:** Status is taken as imported and frozen in `decision_impacts` at processing time for historical reproducibility. | `test_api_db.py`, `test_api_reversal.py` |
| **A7** | **`Revised` decision status** | `Revised` is mentioned in the problem brief but has no samples in the workbook. **Resolution:** Added DB-only `revises_id` column; `/revise` endpoint returns 501 until B1 provides `plan_revision`. Proposed contract documented in `docs/CONTRACT_PROPOSAL_revises_id.md`. | `test_api_review.py::test_revise_endpoint_returns_501` |
| **A8** | **Authoritative specification** | Official problem brief vs. participant workbook. **Resolution:** Code strictly honors participant workbook rules R1–R5 and README contract. | `test_api_contract.py`, `test_api_golden.py` |
| **A9** | **Free-text decision intake** | Submissions may lack structured fields (`program_id`, `root_work_id`). **Resolution:** Tiered pipeline: structured overrides → template regex parser → LLM fallback → 422 clarification request if unresolvable. | `test_api_decisions.py::test_create_decision_draft_with_overrides` |

---

## 2. Design Questions (Q1–Q6)

| # | Question / Topic | Resolution | Verification Test |
|---|---|---|---|
| **Q1** | **Propagation conditions on edges** | The workbook has no edge condition columns. **Resolution:** R2 is implemented as unconditional transitive reachability (`prerequisite -> dependent`). Traversal includes cycle-guarding. | `test_engine.py::test_transitive_reachability_bfs`, `test_engine.py::test_cycle_safety` |
| **Q2** | **Uncertain / review-required impact** | Should impact analysis flag ambiguous nodes? **Resolution:** Workbook rules fully determine impact. `review_queue` is reserved for structural issues (e.g. reversal of non-approved decision) and action reconciliation. | `test_api_actions.py::test_blocked_creates_review_item`, `test_api_review.py` |
| **Q3** | **LLM role in pipeline** | Should an LLM compute reachability or select recipients? **Resolution:** **Never.** Reachability, recipient selection, and redaction are 100% deterministic code. LLM is optional for text interpretation and message polish only. | `test_api_review.py::test_llm_disabled_never_imports_llm`, `test_api_lifecycle.py::test_message_polish_guards_against_leaks` |
| **Q4** | **Recipient selection criteria** | Are all stakeholders notified? **Resolution:** Only distinct owners of Open affected work items receive notifications. Exactly 1 notification per distinct owner per decision. | `test_api_golden.py::test_golden_headline_numbers`, `test_engine.py::test_distinct_owner_deduplication` |
| **Q5** | **Reversal scope recomputation** | Should a reversal re-traverse the live dependency graph? **Resolution:** **No.** R5 dictates reusing the stored scope from `decision_impacts` of the target decision. Graph is never re-discovered. | `test_api_reversal.py::test_reversal_reuses_stored_scope` |
| **Q6** | **Manager routing and escalation** | Should notifications route to managers? **Resolution:** Out of scope for MVP rules R1–R5; `manager_id` is validated during ingest but reserved for future policy expansion. | `test_api_db.py::test_import_workbook_valid` |
