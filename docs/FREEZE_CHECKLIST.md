# Ripple Intelligence — Freeze Checklist (H20 Holdout)

This checklist must be fully verified and ticked before executing the final single holdout evaluation run.

---

## 1. Codebase & Branch Integration Sequence

- [ ] All team branches merged to `main` in strict order:
  1. `be1` (Deterministic rule engine & core ingest)
  2. `be2` (API, persistence, admin, lifecycle, review queue, docs)
  3. `be3` (Interpreter, explain, LLM adapter)
  4. `fe1` (UI screens, Action Centre, Impact Explorer)
  5. `fe2` (Frontend integration & polish)
- [ ] Working tree clean on `main`: `git status` reports no uncommitted changes.
- [ ] No temporary files or databases tracked: `git ls-files | grep -E '\.db|\.env'` returns empty.

---

## 2. Test Verification

- [ ] Backend test suite: `make test` (or `cd backend && python -m pytest -q`) passes with 100% green:
  ```bash
  114 passed, 2 skipped
  ```
- [ ] Golden baseline verified:
  - 54 approved decisions processed
  - 6 draft decisions held with zero notifications
  - 202 action notifications created (183 Pending, 19 Withdrawn)
  - 28 redacted actions (Confidential decision × Internal clearance)
  - 19 corrections (5 redacted)
  - 33 total redacted notifications
  - 360 audit events
- [ ] Exhaustive leak sweep verified: `test_api_leaks.py` passes across all 21 Internal employees × 29 Confidential decisions.
- [ ] Mock vs. Real parity verified: `test_api_contract.py` passes all 26 contract fixture checks.
- [ ] Smoke test passes: `make smoke` completes with 0 errors against a live running server.
- [ ] Frontend build succeeds: `cd frontend && npm run build` (if frontend exists).

---

## 3. Environment & Configuration Check

- [ ] `.env.example` matches production keys:
  ```
  MOCK_API=0
  LLM_ENABLED=0
  LLM_PROVIDER=
  LLM_API_KEY=
  DB_PATH=ripple.db
  ```
- [ ] Production `.env` has `LLM_ENABLED=0` unless B3 explicitly signs off.
- [ ] Clean database reset performed:
  ```bash
  make clean
  make import-replay
  ```

---

## 4. Single Holdout Evaluation Protocol

> **CRITICAL RULE:** The holdout split (12 decisions) must be executed **EXACTLY ONCE** by the B3 benchmark owner. B2 must NOT run, test, or tune against holdout data prior to this run.

- [ ] Holdout execution command:
  ```bash
  curl -s -X POST -H "X-User: E001" -H "Content-Type: application/json" \
    -d '{"split":"holdout"}' http://localhost:8000/api/benchmark/run
  ```
- [ ] Results recorded in benchmark log.
- [ ] Git release tag created:
  ```bash
  git tag v1-freeze
  ```
