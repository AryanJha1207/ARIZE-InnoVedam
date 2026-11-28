"""Pytest fixtures for DB testing."""
from __future__ import annotations

import shutil
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.db import connect, init_db
from app.services import orgcache
from app.services.importer import import_workbook


@pytest.fixture(scope="session")
def seeded_db_template(tmp_path_factory):
    p = tmp_path_factory.mktemp("db_template") / "template.db"
    conn = connect(str(p))
    init_db(conn)
    import_workbook(conn, None)
    conn.execute("PRAGMA wal_checkpoint(TRUNCATE)")
    conn.close()
    return p


@pytest.fixture()
def db_env(tmp_path, monkeypatch, seeded_db_template):
    dest = tmp_path / "test.db"
    shutil.copy(seeded_db_template, dest)
    monkeypatch.setenv("DB_PATH", str(dest))
    monkeypatch.delenv("MOCK_API", raising=False)
    orgcache.invalidate()
    return dest


@pytest.fixture()
def db_client(db_env):
    from app.main import create_app
    return TestClient(create_app())
