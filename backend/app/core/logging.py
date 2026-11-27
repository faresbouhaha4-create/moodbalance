"""Privacy-respecting logging: request metadata only — never bodies, query strings,
tokens or any user-written content (journal, notes)."""

import logging
import re
import time
import uuid

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request

logger = logging.getLogger("moodbalance.access")
_UUID = re.compile(r"[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}")


def route_template(path: str) -> str:
    """Path without identifiers (and never the query string, which may hold search terms)."""
    return _UUID.sub("{id}", path)


class _DropRecords(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        return False


_DROP = _DropRecords()


def configure_logging(debug: bool) -> None:
    logging.basicConfig(
        level=logging.DEBUG if debug else logging.INFO,
        format="%(asctime)s %(levelname)s %(name)s %(message)s",
    )
    logging.getLogger("moodbalance").setLevel(logging.DEBUG if debug else logging.INFO)
    # SQL echo could leak decrypted values in debugging sessions; keep it off.
    logging.getLogger("sqlalchemy.engine").setLevel(logging.WARNING)
    # uvicorn's own access log prints the full URL *including the query string* (journal
    # search terms!) and the client IP. AccessLogMiddleware replaces it with a redacted line.
    # The filter survives uvicorn re-applying its logging config; --no-access-log is also set.
    uvicorn_access = logging.getLogger("uvicorn.access")
    if _DROP not in uvicorn_access.filters:
        uvicorn_access.addFilter(_DROP)
    uvicorn_access.disabled = True


class AccessLogMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        request_id = request.headers.get("x-request-id") or uuid.uuid4().hex[:16]
        start = time.perf_counter()
        response = await call_next(request)
        path = route_template(request.url.path)
        logger.info(
            "request_id=%s method=%s route=%s status=%s duration_ms=%.1f",
            request_id,
            request.method,
            path,
            response.status_code,
            (time.perf_counter() - start) * 1000,
        )
        response.headers["X-Request-ID"] = request_id
        return response


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "no-referrer")
        response.headers.setdefault("Cache-Control", "no-store")
        response.headers.setdefault("Strict-Transport-Security", "max-age=63072000; includeSubDomains")
        return response


def scrub_sentry_event(event, hint):  # pragma: no cover - used only when Sentry is enabled
    request = event.get("request") or {}
    for key in ("data", "cookies", "query_string"):
        request.pop(key, None)
    headers = request.get("headers") or {}
    headers.pop("authorization", None)
    headers.pop("Authorization", None)
    return event
