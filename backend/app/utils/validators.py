import re
from flask import request
from app.utils.errors import ApiError

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def get_json_body() -> dict:
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return {}
    return data


def require_str(data: dict, field: str, label: str | None = None, *, min_len: int = 1, max_len: int = 500) -> str:
    val = data.get(field)
    if not isinstance(val, str) or not val.strip():
        raise ApiError(400, f"{label or field} is required.")
    cleaned = val.strip()
    if len(cleaned) < min_len:
        raise ApiError(400, f"{label or field} must be at least {min_len} characters.")
    if len(cleaned) > max_len:
        raise ApiError(400, f"{label or field} must not exceed {max_len} characters.")
    return cleaned


def require_email(data: dict, field: str = "email") -> str:
    email = require_str(data, field, "Email", max_len=160).lower()
    if not EMAIL_RE.match(email):
        raise ApiError(400, "Enter a valid email address.")
    return email


def optional_str(data: dict, field: str, default: str = "", max_len: int = 2000) -> str:
    val = data.get(field)
    if val is None:
        return default
    cleaned = str(val).strip()
    return cleaned[:max_len]


def safe_int(val, default: int = 0) -> int:
    try:
        return int(val)
    except (TypeError, ValueError):
        return default
