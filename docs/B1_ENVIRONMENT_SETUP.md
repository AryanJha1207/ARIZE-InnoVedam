# Backend Python Environment

The backend is a Python modular monolith in `backend/app`. Python 3.11 is the
project's documented baseline. Use the repository root `requirements.txt` for
backend runtime packages and `backend/requirements-dev.txt` for test coverage.
The optional Gemini provider SDK is isolated in `backend/requirements-llm.txt`.

## Install

From the repository root:

```bash
python3.11 -m venv backend/.venv
source backend/.venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -r requirements.txt -r backend/requirements-dev.txt
# Optional: only when enabling live Gemini calls
python -m pip install -r backend/requirements-llm.txt
```

The acceptance workspace uses Python 3.14.7. Runtime and test dependencies are
installed in `backend/.venv`; the full backend suite and development benchmark
were run successfully. See
[`BACKEND_INTEGRATION_ACCEPTANCE.md`](BACKEND_INTEGRATION_ACCEPTANCE.md) for results.

## Configuration

Copy `.env.example` to `.env` if desired. The application does not load `.env`
itself. Export its values in your shell before starting the server, or use a
dotenv mechanism in your local process manager. Keep API keys out of source
control and logs. LLM is disabled by default; no key or Gemini SDK is required
for offline operation.

The code reads `DB_PATH`, `MOCK_API`, `LLM_ENABLED`, `LLM_PROVIDER`,
`GEMINI_API_KEY`, `LLM_API_KEY`, `LLM_MODEL`, and `LLM_TIMEOUT_SECONDS`. Defaults
and exact semantics are documented in `BACKEND_RUN_GUIDE.md`.

## Tests and coverage

From `backend/` with the environment active:

```bash
python -m pytest -q
python -m pytest --cov=app --cov-report=term-missing -q
```

The second command uses `pytest-cov` from `backend/requirements-dev.txt`.

## B1 boundary

`backend/app/core/` contains deterministic B1 rules and mapping adapters. It
does not own HTTP routes, SQLite persistence, or provider access. Workbook
loading uses pandas/openpyxl; the core rule and in-memory engine paths do not
open databases or call network services.
