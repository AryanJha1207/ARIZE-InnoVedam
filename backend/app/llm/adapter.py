"""Provider-agnostic LLM adapter using Google Gemini (google-genai) with offline fallback."""
from __future__ import annotations

import json
import os
from typing import Any, Optional

DEFAULT_MODEL = "gemini-3.8-flash"
DEFAULT_TIMEOUT_SECONDS = 10.0


def _load_gemini_sdk():
    """Return the optional SDK modules, or None when Gemini support is absent."""
    try:
        from google import genai
        from google.genai import errors as genai_errors
        from google.genai import types
    except ImportError:
        return None
    return genai, genai_errors, types


def _resolve_timeout(timeout: Optional[float]) -> float:
    if timeout is not None:
        return max(0.1, float(timeout))
    raw = os.getenv("LLM_TIMEOUT_SECONDS", "").strip()
    if raw:
        try:
            return max(0.1, float(raw))
        except ValueError:
            pass
    return DEFAULT_TIMEOUT_SECONDS


def _get_gemini_config(timeout: Optional[float]) -> Optional[tuple[str, str, float]]:
    """Return (api_key, model, timeout_seconds) if Gemini is enabled and configured."""
    if os.getenv("LLM_ENABLED", "0") != "1":
        return None
    provider = os.getenv("LLM_PROVIDER", "gemini").strip().lower()
    if provider != "gemini":
        return None
    api_key = (os.getenv("GEMINI_API_KEY") or os.getenv("LLM_API_KEY") or "").strip()
    if not api_key:
        return None
    model = os.getenv("LLM_MODEL", DEFAULT_MODEL).strip() or DEFAULT_MODEL
    return api_key, model, _resolve_timeout(timeout)


def _is_auth_error(exc: Exception) -> bool:
    code = getattr(exc, "code", None) or getattr(exc, "status_code", None)
    if code in (401, 403):
        return True
    msg = str(exc).upper()
    return "API_KEY_INVALID" in msg or "PERMISSION_DENIED" in msg or "UNAUTHENTICATED" in msg


def _generate(
    prompt: str,
    *,
    timeout: Optional[float] = None,
    response_mime_type: Optional[str] = None,
) -> Optional[str]:
    cfg = _get_gemini_config(timeout)
    if cfg is None:
        return None
    # Keep the Gemini SDK optional so the complete backend can start and run
    # offline when the feature is disabled or its optional package is absent.
    sdk = _load_gemini_sdk()
    if sdk is None:
        return None
    genai, genai_errors, types = sdk
    api_key, model, timeout_seconds = cfg

    http_options = types.HttpOptions(timeout=int(timeout_seconds * 1000))
    gen_config_kwargs: dict[str, Any] = {"temperature": 0.1}
    if response_mime_type:
        gen_config_kwargs["response_mime_type"] = response_mime_type
    gen_config = types.GenerateContentConfig(**gen_config_kwargs)

    # Maximum 1 retry (2 attempts total) on transient failures
    for attempt in range(2):
        try:
            client = genai.Client(api_key=api_key, http_options=http_options)
            response = client.models.generate_content(
                model=model,
                contents=prompt,
                config=gen_config,
            )
            text = getattr(response, "text", None)
            if isinstance(text, str) and text.strip():
                return text.strip()
            return None
        except genai_errors.APIError as exc:
            if _is_auth_error(exc):
                return None
            if attempt == 0:
                continue
            return None
        except (TimeoutError, OSError, ValueError, Exception):
            if attempt == 0:
                continue
            return None
    return None


def call_llm_text(prompt: str, timeout: Optional[float] = None) -> Optional[str]:
    """Call Gemini and return plain text, or None when disabled/unconfigured/failed."""
    return _generate(prompt, timeout=timeout)


def call_llm_json(prompt: str, timeout: Optional[float] = None) -> Optional[dict[str, Any]]:
    """Call Gemini expecting a JSON object, validate it, or return None on failure."""
    raw = _generate(prompt, timeout=timeout, response_mime_type="application/json")
    if not raw:
        return None
    cleaned = raw.strip()
    if cleaned.startswith("```"):
        cleaned = cleaned.strip("`")
        if cleaned.startswith("json"):
            cleaned = cleaned[4:].strip()
    try:
        parsed = json.loads(cleaned)
        return parsed if isinstance(parsed, dict) else None
    except json.JSONDecodeError:
        return None
