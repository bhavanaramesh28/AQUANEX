"""Security utilities: password/token hashing, signed sessions, headers, and audit logging."""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import logging
import os
import secrets
import time
from typing import Optional

from fastapi import HTTPException, Request, Response
from starlette.middleware.base import BaseHTTPMiddleware

audit_logger = logging.getLogger("aquanex.audit")
if not audit_logger.handlers:
    handler = logging.StreamHandler()
    handler.setFormatter(logging.Formatter("%(asctime)s [AUDIT] %(message)s"))
    audit_logger.addHandler(handler)
    audit_logger.setLevel(logging.INFO)

_PROCESS_SECRET = secrets.token_bytes(32)
MAX_REQUEST_BYTES = 5 * 1024 * 1024  # 5 MB
SESSION_COOKIE_NAME = "aquanex_session"


def _signing_key() -> bytes:
    env_secret = os.getenv("SESSION_SECRET") or os.getenv("SECRET_KEY") or ""
    return env_secret.encode("utf-8") if env_secret else _PROCESS_SECRET


def hash_password(password: str, salt: Optional[bytes] = None) -> str:
    """Hash a password with PBKDF2-HMAC-SHA256 and a random 16-byte salt."""
    salt_bytes = salt or secrets.token_bytes(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt_bytes, 200_000)
    return f"pbkdf2_sha256$200000${base64.b64encode(salt_bytes).decode()}${base64.b64encode(dk).decode()}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Verify a password against a PBKDF2-HMAC-SHA256 hash in constant time."""
    try:
        algo, iters_s, salt_b64, dk_b64 = stored_hash.split("$", 3)
        if algo != "pbkdf2_sha256":
            return False
        salt = base64.b64decode(salt_b64)
        expected = base64.b64decode(dk_b64)
        actual = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, int(iters_s))
        return hmac.compare_digest(actual, expected)
    except (ValueError, TypeError):
        return False


def create_session_token(subject: str, role: str, ttl_seconds: int = 28800) -> str:
    """Create an HMAC-SHA256 signed session token with explicit expiration."""
    payload = {
        "sub": subject[:80],
        "role": role,
        "exp": int(time.time()) + ttl_seconds,
    }
    raw = json.dumps(payload, separators=(",", ":")).encode("utf-8")
    b64 = base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")
    sig = hmac.new(_signing_key(), b64.encode("ascii"), hashlib.sha256).hexdigest()
    return f"{b64}.{sig}"


def verify_session_token(token: str) -> Optional[dict]:
    """Validate signature and expiration of a signed session token."""
    if not token or "." not in token:
        return None
    try:
        b64, sig = token.split(".", 1)
        expected_sig = hmac.new(_signing_key(), b64.encode("ascii"), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(sig, expected_sig):
            return None
        padded = b64 + "=" * (-len(b64) % 4)
        payload = json.loads(base64.urlsafe_b64decode(padded))
        if int(payload.get("exp", 0)) < int(time.time()):
            return None
        return payload
    except (ValueError, TypeError, json.JSONDecodeError):
        return None


def validate_gemini_https_url(url: str) -> str:
    """Allow only official HTTPS Gemini API endpoints (prevents SSRF / unsafe schemes)."""
    if not url.startswith("https://generativelanguage.googleapis.com/"):
        raise ValueError("Blocked non-HTTPS or untrusted external AI endpoint.")
    return url


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """Enforce request body size limits and standard HTTP security headers."""

    async def dispatch(self, request: Request, call_next) -> Response:
        content_len = request.headers.get("content-length")
        if content_len:
            try:
                if int(content_len) > MAX_REQUEST_BYTES:
                    return Response(
                        content=json.dumps({"detail": "Request payload exceeds 5 MB limit."}),
                        status_code=413,
                        media_type="application/json",
                    )
            except ValueError:
                return Response(
                    content=json.dumps({"detail": "Invalid Content-Length header."}),
                    status_code=400,
                    media_type="application/json",
                )

        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "geolocation=(), microphone=(), camera=()"
        response.headers["X-XSS-Protection"] = "0"
        if not request.url.path.startswith(("/docs", "/redoc")):
            response.headers["Content-Security-Policy"] = (
                "default-src 'self'; "
                "img-src 'self' data: blob: https://*.tile.openstreetmap.org; "
                "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
                "font-src 'self' https://fonts.gstatic.com; "
                "connect-src 'self'; "
                "frame-ancestors 'none'"
            )
        if request.url.path.startswith("/api/auth") or request.url.path.startswith("/api/reports"):
            response.headers["Cache-Control"] = "no-store"
        return response
