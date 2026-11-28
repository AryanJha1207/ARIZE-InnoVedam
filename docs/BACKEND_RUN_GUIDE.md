# Backend Run Guide

## Environment

From the repository root, install runtime and test packages:

```bash
python3.11 -m venv backend/.venv
source backend/.venv/bin/activate
python -m pip install -r requirements.txt -r backend/requirements-dev.txt
```

For live Gemini only, additionally run `python -m pip install -r
backend/requirements-llm.txt`. The code itself does not load `.env`; export
values from `.env.example` in the shell or configure the server process.

## Environment variables

| Variable | Reader | Required? | Default / accepted values | Missing behavior | Offline effect |
| --- | --- | --- | --- | --- | --- |
| `DB_PATH` | `app.db.db_path` | No | `ripple.db`; absolute or root-relative path | Uses the default database file at the repository root | No network use |
| `MOCK_API` | `app.main.create_app` | No | Only exact `1` enables mock routes | Database-backed application | `1` avoids SQLite; AI router is not mounted in mock mode |
| `LLM_ENABLED` | interpreter, messaging, adapter | No | Defaults `0`; only exact `1` enables calls | All deterministic fallbacks | Keep `0` for offline mode |
| `LLM_PROVIDER` | `app.llm.adapter` | Only if enabling LLM | Defaults to `gemini`; only `gemini` accepted | Unsupported or empty provider disables calls | No provider call |
| `GEMINI_API_KEY` | interpreter and adapter | Only if enabling Gemini and no fallback key | No default; preferred key | Tries `LLM_API_KEY`, then no model call | Empty key means no LLM use |
| `LLM_API_KEY` | interpreter and adapter | No | No default; fallback key | No model call if preferred key is also absent | Empty keys mean no LLM use |
| `LLM_MODEL` | `app.llm.adapter` | No | `gemini-3.8-flash`; any non-empty model name | Uses default | Not used when LLM disabled |
| `LLM_TIMEOUT_SECONDS` | `app.llm.adapter` | No | `10.0`; parsed as float, clamped to at least `0.1` | Invalid/missing values use `10.0` | Not used when LLM disabled |

No other `os.getenv`/`os.environ` reads were found under `backend/app` during
this acceptance review. The Gemini SDK is optional and imported only when a
call is configured. No `.env` loader is configured in the application.

## Start and smoke-check

```bash
source backend/.venv/bin/activate
set -a
source .env
set +a
cd backend
python -m uvicorn app.main:app --reload
```

With `MOCK_API=0`, application import initializes the database, imports the
workbook if the employee table is empty, and auto-discovers `app.api` routers.
Then check:

```bash
curl -i http://127.0.0.1:8000/api/health
curl -i http://127.0.0.1:8000/api/employees
```

The health route is public. Protected routes need a valid `X-User` employee ID.
`GET /api/employees` is public per `contracts/API_CONTRACT.md`.

## Import and replay

From another terminal, with the server running:

```bash
curl -i -X POST http://127.0.0.1:8000/api/import \
  -H 'X-User: E001' \
  -F 'file=@data/PS02_Ripple_Effect.xlsx'

curl -i -X POST http://127.0.0.1:8000/api/replay \
  -H 'X-User: E001' -H 'Content-Type: application/json' \
  -d '{"split":"all"}'
```

The import replaces workbook-backed data and clears derived state. Replay is
mutating and processes decisions; use a disposable database (`DB_PATH`) for
acceptance runs.

## Test and development benchmark

```bash
cd backend
python -m pytest -q
python -m pytest --cov=app --cov-report=term-missing -q
python -m app.benchmark.run --split dev
```

The benchmark runner defaults to `dev`. Do not run `--split holdout` or
`--split all` without explicit final-run approval; `all` includes holdout.

## Acceptance results

Python 3.14.7 is used in the acceptance workspace. The test suite and dev
benchmark commands above have been executed successfully; see
[`BACKEND_INTEGRATION_ACCEPTANCE.md`](BACKEND_INTEGRATION_ACCEPTANCE.md) for
results and remaining limitations.
