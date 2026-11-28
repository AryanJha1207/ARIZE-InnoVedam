mock:
	cd backend && MOCK_API=1 uvicorn app.main:app --reload --port 8000

test:
	cd backend && python -m pytest -q
