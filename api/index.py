"""Vercel FastAPI serverless entrypoint."""
import os
import sys
from pathlib import Path

_ROOT_DIR = Path(__file__).resolve().parent.parent
_BACKEND_DIR = str(_ROOT_DIR / "backend")

if _BACKEND_DIR not in sys.path:
    sys.path.insert(0, _BACKEND_DIR)

# Vercel serverless functions have a read-only filesystem except /tmp
if os.getenv("VERCEL") and not os.getenv("DB_PATH"):
    os.environ["DB_PATH"] = "/tmp/ripple.db"

from fastapi import HTTPException  # noqa: E402
from fastapi.responses import FileResponse  # noqa: E402
from fastapi.staticfiles import StaticFiles  # noqa: E402

from app.main import app  # noqa: E402

_DIST_DIR = (_ROOT_DIR / "frontend" / "dist").resolve()

if _DIST_DIR.is_dir():
    _assets_dir = _DIST_DIR / "assets"
    if _assets_dir.is_dir():
        app.mount("/assets", StaticFiles(directory=str(_assets_dir)), name="frontend-assets")

    @app.get("/", include_in_schema=False)
    @app.get("/{full_path:path}", include_in_schema=False)
    def _serve_spa(full_path: str = ""):
        if full_path == "api" or full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="Not Found")
        if full_path:
            candidate = (_DIST_DIR / full_path).resolve()
            if candidate.is_relative_to(_DIST_DIR) and candidate.is_file():
                return FileResponse(str(candidate))
        index_file = _DIST_DIR / "index.html"
        if index_file.is_file():
            return FileResponse(str(index_file))
        raise HTTPException(status_code=404, detail="Frontend build not found")
