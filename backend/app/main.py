"""Ripple Intelligence API — application factory."""
import importlib
import json
import os
import pkgutil

from fastapi import Depends, FastAPI
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app import api as api_pkg
from app import db, repo
from app.services import auth
from app.services.errors import ApiError, error_body


def _wire_directory() -> None:
    """Set up the employee directory from the database."""
    def _db_get_employee(eid: str):
        conn = db.connect()
        try:
            return repo.get_employee(conn, eid)
        finally:
            conn.close()

    auth.set_directory(_db_get_employee)


def ensure_seeded() -> None:
    """Initialize DB and seed with default workbook if empty."""
    conn = db.connect()
    try:
        db.init_db(conn)
        emps = repo.list_employees(conn)
        if not emps:
            from app.services.importer import import_workbook
            import_workbook(conn, None)
        from app.services.demo_config import ensure_demo_subgraph
        ensure_demo_subgraph(conn)
    finally:
        conn.close()


def create_app() -> FastAPI:
    app = FastAPI(title="Ripple Intelligence API", version="1")

    # CORS
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["http://localhost:5173"],
        allow_methods=["*"],
        allow_headers=["*"],
        allow_credentials=False,
    )

    # Exception handlers
    @app.exception_handler(ApiError)
    async def _api(_, e: ApiError):
        return JSONResponse(error_body(e.code, e.message, e.details), status_code=e.status)

    @app.exception_handler(RequestValidationError)
    async def _val(_, e):
        return JSONResponse(
            error_body(
                "validation_error",
                "Request validation failed",
                {"errors": json.loads(json.dumps(e.errors(), default=str))},
            ),
            status_code=422,
        )

    @app.exception_handler(StarletteHTTPException)
    async def _http(_, e):
        code = {
            401: "unauthenticated",
            403: "forbidden",
            404: "not_found",
            409: "conflict",
        }.get(e.status_code, "validation_error")
        return JSONResponse(error_body(code, str(e.detail)), status_code=e.status_code)

    @app.exception_handler(Exception)
    async def _any(_, e):
        return JSONResponse(error_body("internal_error", "Unexpected server error"), status_code=500)

    # Mock mode branch (never touches DB)
    if os.getenv("MOCK_API") == "1":
        from app.services import mock
        auth.set_directory(mock.employees_by_id().get)
        app.include_router(mock.mock_public_router)
        app.include_router(mock.mock_router, dependencies=[Depends(auth.require_user)])
        return app

    # Ensure database is initialized and seeded
    ensure_seeded()

    # Wire employee directory to DB
    _wire_directory()

    # Auto-discover routers from app.api package
    for m in sorted(pkgutil.iter_modules(api_pkg.__path__), key=lambda x: x.name):
        mod = importlib.import_module(f"app.api.{m.name}")
        if hasattr(mod, "public_router"):
            app.include_router(mod.public_router)
        if hasattr(mod, "router"):
            app.include_router(mod.router, dependencies=[Depends(auth.require_user)])

    return app


app = create_app()
