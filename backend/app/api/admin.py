"""Admin API routes: import, replay, reset, benchmark."""
from __future__ import annotations

import sqlite3
from typing import Literal

from fastapi import APIRouter, Depends, File, UploadFile
from pydantic import BaseModel

from app.db import get_db
from app.schemas import BenchmarkResult, Employee
from app.services import admin, orgcache
from app.services.auth import require_user
from app.services.errors import ApiError
from app.services.importer import import_workbook

router = APIRouter(prefix="/api")


class ReplayRequest(BaseModel):
    split: str = "all"


class BenchmarkRunRequest(BaseModel):
    split: Literal["dev", "holdout", "all"] = "dev"


@router.post("/import")
def import_data(file: UploadFile | None = File(None), db: sqlite3.Connection = Depends(get_db)):
    file_bytes = file.file.read() if file is not None else None
    return import_workbook(db, file_bytes)


@router.post("/replay")
def replay(
    req: ReplayRequest,
    db: sqlite3.Connection = Depends(get_db),
    viewer: Employee = Depends(require_user),
):
    return admin.replay(db, split=req.split, actor=viewer.employee_id)


@router.post("/reset")
def reset(
    db: sqlite3.Connection = Depends(get_db),
    viewer: Employee = Depends(require_user),
):
    return admin.reset(db)


@router.post("/benchmark/run", response_model=BenchmarkResult)
def benchmark_run(
    req: BenchmarkRunRequest,
    db: sqlite3.Connection = Depends(get_db),
    viewer: Employee = Depends(require_user),
):
    try:
        from app.benchmark.run import run_benchmark
    except (ImportError, ModuleNotFoundError) as e:
        raise ApiError(501, "not_implemented", f"Benchmark runner not yet implemented: {e}")

    try:
        org = orgcache.get_org(db)
        return run_benchmark(req.split, org)
    except NotImplementedError as e:
        raise ApiError(501, "not_implemented", f"Benchmark runner not implemented: {e}")
