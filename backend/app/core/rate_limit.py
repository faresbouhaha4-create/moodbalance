"""Fixed-window rate limiter. In-memory by default; Redis when REDIS_URL is set
(required as soon as the API runs with more than one worker/instance)."""

import threading
import time
from collections import defaultdict

from fastapi import HTTPException, Request, status

from app.core.config import get_settings


class _MemoryBackend:
    def __init__(self) -> None:
        self._hits: dict[str, tuple[int, float]] = defaultdict(lambda: (0, 0.0))
        self._lock = threading.Lock()

    def hit(self, key: str, window: int) -> int:
        now = time.monotonic()
        with self._lock:
            count, start = self._hits[key]
            if now - start >= window:
                count, start = 0, now
            count += 1
            self._hits[key] = (count, start)
            return count

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


class _RedisBackend:  # pragma: no cover - exercised in staging/production
    def __init__(self, url: str) -> None:
        import redis  # optional dependency

        self._r = redis.Redis.from_url(url)

    def hit(self, key: str, window: int) -> int:
        bucket = f"rl:{key}:{int(time.time() // window)}"
        pipe = self._r.pipeline()
        pipe.incr(bucket)
        pipe.expire(bucket, window)
        return int(pipe.execute()[0])

    def reset(self) -> None:
        pass


_backend = None


def backend():
    global _backend
    if _backend is None:
        url = get_settings().redis_url
        _backend = _RedisBackend(url) if url else _MemoryBackend()
    return _backend


def client_ip(request: Request) -> str:
    # Behind a trusted reverse proxy, uvicorn's --proxy-headers sets request.client correctly.
    return request.client.host if request.client else "unknown"


class RateLimit:
    """FastAPI dependency: `Depends(RateLimit("auth", per_minute=10))`."""

    def __init__(self, group: str, per_minute: int | None = None):
        self.group = group
        self.per_minute = per_minute

    def __call__(self, request: Request) -> None:
        settings = get_settings()
        limit = self.per_minute or (
            settings.rate_limit_auth_per_minute if self.group == "auth" else settings.rate_limit_default_per_minute
        )
        count = backend().hit(f"{self.group}:{client_ip(request)}", 60)
        if count > limit:
            raise HTTPException(
                status.HTTP_429_TOO_MANY_REQUESTS,
                "Trop de tentatives. Réessaie dans une minute.",
                headers={"Retry-After": "60"},
            )
