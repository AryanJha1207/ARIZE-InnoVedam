ROOT_DIR := $(shell pwd)
PYTHON := $(shell [ -f $(ROOT_DIR)/.venv/bin/python ] && echo $(ROOT_DIR)/.venv/bin/python || which python3 || echo python)

mock:
	cd backend && MOCK_API=1 $(PYTHON) -m uvicorn app.main:app --reload --port 8000

test:
	cd backend && $(PYTHON) -m pytest -q

smoke: scripts/smoke.sh
	bash scripts/smoke.sh
