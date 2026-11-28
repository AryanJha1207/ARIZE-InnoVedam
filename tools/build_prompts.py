"""Build one self-contained AI prompt per role: preamble + SHARED_CONTEXT + API_CONTRACT + role brief + code contract.
Run from repo root: python tools/build_prompts.py"""
from pathlib import Path
R = Path(__file__).resolve().parents[1]
rd = lambda p: (R / p).read_text()
shared, contract = rd("docs/SHARED_CONTEXT.md"), rd("contracts/API_CONTRACT.md")
schemas, types = rd("backend/app/schemas.py"), rd("frontend/src/types.ts")
fx = lambda *names: "\n\n".join(f"### contracts/fixtures/{n}\n```json\n{rd('contracts/fixtures/' + n)}\n```" for n in names)

ROLES = {
 "B1": ("Backend 1 — Core Rules Engine & Data Integrity", "docs/roles/B1_core_engine.md", "backend"),
 "B2": ("Backend 2 — Persistence, API, Lifecycle & Integration", "docs/roles/B2_api_persistence.md", "backend"),
 "B3": ("Backend 3 — Interpretation, LLM Layer & Evaluation", "docs/roles/B3_language_eval.md", "backend"),
 "F1": ("Frontend 1 — App Shell, API Client, Decision Flow, Dashboard, Audit", "docs/roles/F1_app_decision_flow.md", "frontend"),
 "F2": ("Frontend 2 — Impact Explorer & Action Centre", "docs/roles/F2_impact_actions.md", "frontend"),
}
PRE = """# INSTRUCTIONS TO THE AI ASSISTANT

You are the AI pair-programmer for **{title}** on a 5-person hackathon team building *Ripple Intelligence* (INNOVEDAM 2026, PS-02). Everything you need is in this document: the challenge, the verified dataset facts and business rules, the architecture, the frozen API contract, the file-ownership map and your role brief.

How to work:
1. Read the whole document first. Then restate in 5 bullets what you will build first (your role's earliest deliverables) and wait for the user's go-ahead only if something is ambiguous; otherwise start.
2. **Edit only the files your role owns.** If a task needs a change in someone else's file, do not make it: write a short note for the user to send to the owner.
3. Never change the contract (schemas.py, types.ts, API_CONTRACT.md, fixtures) on your own. If you believe it is wrong, say so and propose the exact diff.
4. The business rules R1–R5 and the verified dataset facts are authoritative. Do not invent dependency conditions, do not hard-code workbook answers, never un-redact confidential data, and never let an LLM decide impact, recipients or approval.
5. Write tests with your code and run them (`cd backend && python -m pytest -q` / `cd frontend && npm run build`). Work in small, mergeable steps; keep `main` runnable.
6. If the user's repo is available, read the real files before editing (this document describes them; the repo wins on details). If it is not available, ask the user to paste the specific files you need.
7. Be concise in explanations; put the effort into correct, tested code.

---

"""
OUT = R / "docs" / "ai_prompts"; OUT.mkdir(exist_ok=True, parents=True)
for k, (title, brief, side) in ROLES.items():
    code = (f"\n\n---\n\n# CODE CONTRACT — backend/app/schemas.py (Pydantic, frozen)\n```python\n{schemas}\n```\n" if side == "backend" else
            f"\n\n---\n\n# CODE CONTRACT — frontend/src/types.ts (frozen)\n```ts\n{types}\n```\n\n# SAMPLE PAYLOADS (real engine output; more in contracts/fixtures/)\n" +
            fx("decision_detail_B008_internal_viewer_E012.json", "notifications_mine_E012.json", "interpret_needs_clarification.json", "error_invalid_transition.json"))
    body = PRE.format(title=title) + shared + "\n\n---\n\n# API CONTRACT\n\n" + contract + "\n\n---\n\n# YOUR ROLE BRIEF\n\n" + rd(brief) + code
    (OUT / f"PROMPT_{k}.md").write_text(body)
    print(k, len(body.split()), "words")
