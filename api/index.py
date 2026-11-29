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

from app.main import app  # noqa: E402, F401
