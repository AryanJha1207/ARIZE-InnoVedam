ROOT_DIR := $(shell pwd)
PY ?= $(shell [ -f $(ROOT_DIR)/.venv/bin/python ] && echo $(ROOT_DIR)/.venv/bin/python || which python3 || echo python)

setup:
	$(PY) -m pip install -r requirements.txt
	[ -d frontend ] && (cd frontend && npm install) || true

dev:
	@trap 'kill 0' INT TERM; (cd backend && $(PY) -m uvicorn app.main:app --host 0.0.0.0 --reload --port 8000) & ([ -d frontend ] && (cd frontend && npm run dev) || true) & wait

mock:
	cd backend && MOCK_API=1 $(PY) -m uvicorn app.main:app --host 0.0.0.0 --reload --port 8000

test:
	cd backend && $(PY) -m pytest -q

smoke: scripts/smoke.sh
	bash scripts/smoke.sh

import-replay:
	curl -s -X POST -H "X-User: E001" localhost:8000/api/import && curl -s -X POST -H "X-User: E001" -H "Content-Type: application/json" -d '{"split":"all"}' localhost:8000/api/replay

clean:
	rm -f ripple.db ripple.db-wal ripple.db-shm backend/ripple.db backend/ripple.db-wal backend/ripple.db-shm
