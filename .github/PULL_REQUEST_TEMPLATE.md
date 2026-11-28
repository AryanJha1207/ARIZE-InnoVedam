## Summary
<!-- Brief description of the changes in this pull request -->

## Owner & Area
- **Role:** B1 / B2 / B3 / F1 / F2
- **Subsystem:** [ ] Core Engine  [ ] API & Services  [ ] Persistence  [ ] LLM/Interpreter  [ ] Frontend UI  [ ] Documentation

---

## Tests Run
<!-- List test commands and summary line (e.g. pytest output) -->
- [ ] `make test` passed: `___ passed in ___s`
- [ ] `make smoke` passed against live server

---

## Contract Change Checklist
<!-- Any change touching schemas.py, types.ts, API_CONTRACT.md, or contracts/fixtures/ MUST be synchronized across all files -->
- [ ] Does this PR modify public API contracts? (Yes / No)
- If Yes, confirm:
  - [ ] `backend/app/schemas.py` updated
  - [ ] `frontend/src/types.ts` updated
  - [ ] `contracts/API_CONTRACT.md` updated
  - [ ] `contracts/fixtures/*.json` updated and verified
  - [ ] Approved by B2 (Integrator): `@integrator`
  - [ ] Approved by F1 (Frontend lead): `@frontend-lead`

---

## Cross-Area File Boundaries
- [ ] Does this PR touch files outside your owned area? (Yes / No)
  - If Yes, list files and owner acknowledgement:
  - File: `___`, Owner Ack: `___`

---

## Confidentiality & Security Guard
- [ ] Verified that no confidential decision text or tokens leak to Internal clearance viewers in responses, logs, or fixtures.
- [ ] Verified that `services/visibility.py` remains the single authority on redaction.
- [ ] Verified that `audit_logs` remains append-only and protected by triggers.
