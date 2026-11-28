# Graph Report - ARIZE-InnoVedam  (2026-11-28)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 668 nodes · 1970 edges · 26 communities (22 shown, 4 thin omitted)
- Extraction: 93% EXTRACTED · 7% INFERRED · 0% AMBIGUOUS · INFERRED: 138 edges (avg confidence: 0.94)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `036ba74d`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Employee
- api/admin.py
- Org
- create_app
- orgcache.py
- services/admin.py
- ApiError
- mock.py
- repo.py
- db.py
- connect
- json
- list_notifications
- test_api_actions.py
- api/decisions.py
- list_decisions
- test_api_decisions.py
- apply_reversal
- test_api_lifecycle.py
- test_api_reversal.py
- tx
- approve_decision
- setup_db
- setup_db
- smoke.sh

## God Nodes (most connected - your core abstractions)
1. `Employee` - 72 edges
2. `connect()` - 64 edges
3. `Org` - 52 edges
4. `RippleEngine` - 36 edges
5. `ApiError` - 35 edges
6. `create_app()` - 35 edges
7. `get_org()` - 27 edges
8. `apply_reversal()` - 27 edges
9. `DecisionDetail` - 26 edges
10. `fx()` - 25 edges

## Surprising Connections (you probably didn't know these)
- `generate_fixtures()` --uses--> `Org`  [INFERRED]
  tools/make_fixtures.py → backend/app/core/ingest.py
- `generate_fixtures()` --uses--> `RippleEngine`  [INFERRED]
  tools/make_fixtures.py → backend/app/engine.py
- `RippleEngine` --uses--> `AuditEvent`  [INFERRED]
  backend/app/engine.py → backend/app/schemas.py
- `create_decision()` --uses--> `CreateDecisionRequest`  [INFERRED]
  backend/app/api/decisions.py → backend/app/schemas.py
- `create_decision()` --uses--> `CreateDecisionRequest`  [INFERRED]
  backend/app/services/decisions.py → backend/app/schemas.py

## Import Cycles
- None detected.

## Communities (26 total, 4 thin omitted)

### Community 0 - "Employee"
Cohesion: 0.06
Nodes (40): get_audit(), AuditEvent, BenchmarkResult, CreateDecisionRequest, DashboardCounts, Decision, DecisionSummary, Employee (+32 more)

### Community 1 - "api/admin.py"
Cohesion: 0.05
Nodes (28): benchmark_run(), BenchmarkRunRequest, import_data(), replay(), ReplayRequest, reset(), list_notifications(), resolve_notification() (+20 more)

### Community 2 - "Org"
Cohesion: 0.08
Nodes (20): Org, RippleEngine, split_ids(), make_split(), get_engine_result(), engine(), org(), test_aggregate_counts() (+12 more)

### Community 3 - "create_app"
Cohesion: 0.06
Nodes (22): db_path(), create_app(), _any(), _api(), _http(), _val(), _wire_directory(), _db_get_employee() (+14 more)

### Community 4 - "orgcache.py"
Cohesion: 0.08
Nodes (17): _parse_decisions(), _parse_dependencies(), _parse_employees(), _parse_rules(), _parse_work_items(), validate_org(), Dependency, Rule (+9 more)

### Community 5 - "services/admin.py"
Cohesion: 0.08
Nodes (13): init_db(), reset_derived(), reset(), build_review_items(), list_reviews(), open_review(), resolve_review(), revise_decision() (+5 more)

### Community 6 - "ApiError"
Cohesion: 0.10
Nodes (15): get_decision(), DecisionDetail, list_notifications(), build_detail(), create_decision(), get_decision_detail(), get_decision_detail_conn(), ApiError (+7 more)

### Community 7 - "mock.py"
Cohesion: 0.14
Nodes (25): employees_by_id(), fx(), mock_audit(), mock_benchmark_run(), mock_create_decision(), mock_dashboard(), mock_decision_approve(), mock_decision_detail() (+17 more)

### Community 8 - "repo.py"
Cohesion: 0.16
Nodes (17): append_audit(), get_notification(), insert_action_log(), insert_decision(), insert_notification(), insert_review(), list_dependencies(), list_reviews() (+9 more)

### Community 9 - "db.py"
Cohesion: 0.11
Nodes (5): engine_baseline(), test_headline_golden_numbers(), test_idempotent_approve_process_reverse(), test_jury_style_sequential_flow(), test_standard_error_codes_and_envelopes()

### Community 10 - "connect"
Cohesion: 0.12
Nodes (12): connect(), ensure_seeded(), list_employees(), test_audit_is_append_only(), test_import_blocked_returns_422(), test_import_counts(), test_import_twice_identical(), test_notification_idempotency_key_unique() (+4 more)

### Community 11 - "json"
Cohesion: 0.09
Nodes (10): setup_db(), test_benchmark_route_501_or_result(), test_dashboard_matches_fixture_after_full_replay(), test_graph_p008_matches_fixture_shape_for_E012(), test_graph_restricted_nodes(), test_graph_unknown_program_404(), test_org_summary_matches_fixture(), test_mock_does_not_mount_real_routers() (+2 more)

### Community 12 - "list_notifications"
Cohesion: 0.13
Nodes (13): get_employee(), list_audit(), list_notifications(), load_impact(), test_replay_all_numbers(), test_reset_restores(), test_create_draft_creates_no_notifications(), test_per_decision_parity() (+5 more)

### Community 13 - "test_api_actions.py"
Cohesion: 0.11
Nodes (8): setup_db(), test_audit_endpoint_redaction(), test_blocked_creates_review_item_and_unblock_resolves(), test_every_mutation_has_audit_row(), test_notifications_mine_vs_all(), test_resolve_flow(), test_transition_chain(), test_transition_forbidden_for_non_recipient()

### Community 14 - "api/decisions.py"
Cohesion: 0.24
Nodes (10): approve_decision(), create_decision(), get_decision(), list_decisions(), preview_decision(), process_decision(), reverse_decision(), ReverseBody (+2 more)

### Community 15 - "list_decisions"
Cohesion: 0.13
Nodes (9): list_decisions(), list_work_items(), test_replay_dev_and_holdout_partition(), test_replay_order(), test_no_leak_internal_viewer(), test_reversal_parity(), test_leak_sweep_internal_viewers_and_confidential_decisions(), test_draft_zero_notifications() (+1 more)

### Community 16 - "test_api_decisions.py"
Cohesion: 0.13
Nodes (6): seed_data(), test_create_needs_clarification(), test_create_reversal_draft_uses_target_visibility(), test_detail_unknown_404_and_requires_auth_401(), test_list_ordered_and_filtered(), test_list_restricted_for_internal_viewer()

### Community 17 - "apply_reversal"
Cohesion: 0.19
Nodes (5): next_id(), notification_exists(), build_content(), run_impact_pipeline(), apply_reversal()

### Community 18 - "test_api_lifecycle.py"
Cohesion: 0.17
Nodes (4): setup_db(), test_approve_draft_ui_decision_end_to_end(), test_approve_forbidden_for_other_user(), test_closed_items_traversed_not_notified()

### Community 19 - "test_api_reversal.py"
Cohesion: 0.18
Nodes (4): setup_db(), test_reversal_uses_stored_scope(), test_reversal_visibility_redaction(), test_reverse_endpoint_ui_flow()

### Community 20 - "tx"
Cohesion: 0.33
Nodes (3): tx(), process_decision_system(), replay()

### Community 21 - "approve_decision"
Cohesion: 0.50
Nodes (3): approve_decision(), test_concurrent_double_approve(), _approve_thread()

## Knowledge Gaps
- **4 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Employee` connect `Employee` to `api/admin.py`, `Org`, `orgcache.py`, `services/admin.py`, `ApiError`, `mock.py`, `repo.py`, `db.py`, `connect`, `list_notifications`, `api/decisions.py`, `approve_decision`?**
  _High betweenness centrality (0.152) - this node is a cross-community bridge._
- **Are the 45 inferred relationships involving `Employee` (e.g. with `benchmark_run()` and `replay()`) actually correct?**
  _`Employee` has 45 INFERRED edges - model-reasoned connections that need verification._
- **Should `Employee` be split into smaller, more focused modules?**
  _Cohesion score 0.05648625429553265 - nodes in this community are weakly interconnected._
- **Why does `connect()` connect `connect` to `Employee`, `api/admin.py`, `create_app`, `orgcache.py`, `services/admin.py`, `ApiError`, `repo.py`, `db.py`, `json`, `list_notifications`, `test_api_actions.py`, `list_decisions`, `test_api_decisions.py`, `test_api_lifecycle.py`, `test_api_reversal.py`, `approve_decision`?**
  _High betweenness centrality (0.112) - this node is a cross-community bridge._
- **Are the 31 inferred relationships involving `Org` (e.g. with `Decision` and `Dependency`) actually correct?**
  _`Org` has 31 INFERRED edges - model-reasoned connections that need verification._
- **Should `api/admin.py` be split into smaller, more focused modules?**
  _Cohesion score 0.05288207297726071 - nodes in this community are weakly interconnected._
- **Why does `Org` connect `Org` to `Employee`, `orgcache.py`, `services/admin.py`, `ApiError`, `db.py`, `json`, `apply_reversal`, `test_api_lifecycle.py`?**
  _High betweenness centrality (0.088) - this node is a cross-community bridge._