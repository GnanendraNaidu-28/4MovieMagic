import time
from collections import deque
from threading import Lock
from app.utils.errors import ApiError


class LoginRateLimiter:
    """Sliding-window failed login limiter matching 5 attempts / 10 min window."""

    def __init__(self, max_attempts: int = 5, window_seconds: int = 600):
        self.max_attempts = max_attempts
        self.window_seconds = window_seconds
        self._attempts: dict[str, deque[float]] = {}
        self._lock = Lock()

    def assert_allowed(self, key: str) -> None:
        now = time.time()
        with self._lock:
            q = self._attempts.get(key)
            if not q:
                return
            while q and now - q[0] > self.window_seconds:
                q.popleft()
            if len(q) >= self.max_attempts:
                raise ApiError(
                    429,
                    "Too many failed login attempts. Please wait a few minutes before retrying.",
                    code="RATE_LIMITED",
                )

    def record_failure(self, key: str) -> None:
        now = time.time()
        with self._lock:
            q = self._attempts.setdefault(key, deque())
            while q and now - q[0] > self.window_seconds:
                q.popleft()
            q.append(now)

    def clear(self, key: str) -> None:
        with self._lock:
            self._attempts.pop(key, None)
