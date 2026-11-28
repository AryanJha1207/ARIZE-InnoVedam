"""Admin API routes."""
from __future__ import annotations

import sqlite3

from fastapi import APIRouter, Depends, File, UploadFile

from app.db import get_db
from app.services.importer import import_workbook

router = APIRouter(prefix="/api")


@router.post("/import")
def import_data(file: UploadFile | None = File(None), db: sqlite3.Connection = Depends(get_db)):
    file_bytes = file.file.read() if file is not None else None
    return import_workbook(db, file_bytes)
