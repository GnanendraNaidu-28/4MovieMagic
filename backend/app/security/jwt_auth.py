from datetime import datetime, timedelta, timezone
from functools import wraps
import jwt
from flask import current_app, g, request
from app.utils.errors import ApiError


def create_access_token(
    *,
    user_id: str,
    email: str,
    full_name: str,
    role: str,
    must_change_password: bool,
) -> str:
    now = datetime.now(timezone.utc)
    ttl = int(current_app.config.get("JWT_EXPIRATION_SECONDS", 86400))
    payload = {
        "sub": email,
        "userId": user_id,
        "fullName": full_name,
        "role": role,
        "mustChangePassword": bool(must_change_password),
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(seconds=ttl)).timestamp()),
    }
    secret = current_app.config["JWT_SECRET"]
    return jwt.encode(payload, secret, algorithm="HS256")


def decode_token(token: str) -> dict:
    secret = current_app.config["JWT_SECRET"]
    return jwt.decode(token, secret, algorithms=["HS256"])


def _extract_bearer_token() -> str | None:
    auth_header = request.headers.get("Authorization", "")
    if auth_header.lower().startswith("bearer "):
        token = auth_header[7:].strip()
        return token or None
    return None


def resolve_optional_user() -> dict | None:
    if hasattr(g, "current_user"):
        return g.current_user
    token = _extract_bearer_token()
    if not token:
        g.current_user = None
        return None
    try:
        claims = decode_token(token)
        g.current_user = claims
        return claims
    except jwt.PyJWTError:
        g.current_user = None
        return None


def require_auth(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        token = _extract_bearer_token()
        if not token:
            raise ApiError(401, "Authentication required.")
        try:
            claims = decode_token(token)
        except jwt.PyJWTError:
            raise ApiError(401, "Invalid or expired authentication token.")
        g.current_user = claims
        return fn(*args, **kwargs)

    return wrapper


def require_admin(allow_pending_password_change: bool = False):
    def decorator(fn):
        @wraps(fn)
        @require_auth
        def wrapper(*args, **kwargs):
            claims = g.current_user
            if claims.get("role") != "ROLE_ADMIN":
                raise ApiError(403, "Admin role required for this operation.")
            if not allow_pending_password_change:
                user_repo = current_app.extensions["repos"]["users"]
                admin_user = user_repo.find_by_email(claims.get("sub", ""))
                if not admin_user:
                    raise ApiError(401, "Admin account no longer exists.")
                if admin_user.get("mustChangePassword"):
                    raise ApiError(
                        403,
                        "Initial admin password must be changed before accessing admin modules.",
                        code="PASSWORD_CHANGE_REQUIRED",
                    )
            return fn(*args, **kwargs)

        return wrapper

    return decorator
