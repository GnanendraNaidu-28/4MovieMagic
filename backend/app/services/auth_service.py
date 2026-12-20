from datetime import datetime, timedelta, timezone
import logging
import uuid
from app.security.jwt_auth import create_access_token
from app.security.password import hash_password, verify_password
from app.utils.errors import ApiError

log = logging.getLogger("moviemagic.auth")


class AuthService:
    def __init__(self, user_repo, audit_repo, sns, rate_limiter, config: dict):
        self.users = user_repo
        self.audits = audit_repo
        self.sns = sns
        self.rate_limiter = rate_limiter
        self.config = config

    def register(self, full_name: str, email: str, password: str, phone: str = "") -> dict:
        clean_email = email.strip().lower()
        if self.users.find_by_email(clean_email):
            raise ApiError(409, "An account with this email already exists.")

        uid = f"USR-{uuid.uuid4().hex[:8].upper()}"
        now_iso = datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")
        user = {
            "id": uid,
            "userId": uid,
            "fullName": full_name.strip(),
            "email": clean_email,
            "phone": phone.strip() if phone else None,
            "passwordHash": hash_password(password),
            "role": "ROLE_USER",
            "mustChangePassword": False,
            "createdAt": now_iso,
        }
        saved = self.users.save(user)
        log.info("Registered customer userId=%s role=ROLE_USER", saved["userId"])

        token = create_access_token(
            user_id=saved["userId"],
            email=saved["email"],
            full_name=saved["fullName"],
            role=saved["role"],
            must_change_password=False,
        )
        return {"token": token, "tokenType": "Bearer", "user": self.to_profile(saved)}

    def login(self, identifier: str, password: str, client_ip: str = "127.0.0.1") -> dict:
        clean_ident = (identifier or "").strip().lower()
        if not clean_ident:
            raise ApiError(400, "Username or email is required.")

        rate_key = f"{client_ip or 'unknown'}:{clean_ident}"
        self.rate_limiter.assert_allowed(rate_key)

        user = self.users.find_by_identifier(clean_ident)
        if not user or not verify_password(password, user.get("passwordHash", "")):
            self.rate_limiter.record_failure(rate_key)
            raise ApiError(401, "Invalid username, email, or password.")

        self.rate_limiter.clear(rate_key)
        token = create_access_token(
            user_id=user["userId"],
            email=user["email"],
            full_name=user["fullName"],
            role=user.get("role", "ROLE_USER"),
            must_change_password=bool(user.get("mustChangePassword", False)),
        )
        log.info("Authenticated userId=%s role=%s", user["userId"], user.get("role"))
        return {"token": token, "tokenType": "Bearer", "user": self.to_profile(user)}

    def change_password(self, email: str, current_password: str, new_password: str) -> dict:
        user = self.users.find_by_email(email)
        if not user:
            raise ApiError(404, "User not found.")

        if not verify_password(current_password, user.get("passwordHash", "")):
            raise ApiError(400, "Current password is incorrect.")
        if verify_password(new_password, user.get("passwordHash", "")):
            raise ApiError(400, "New password must differ from the current password.")

        user["passwordHash"] = hash_password(new_password)
        user["mustChangePassword"] = False
        saved = self.users.save(user)

        if saved.get("role") == "ROLE_ADMIN":
            now_iso = datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")
            self.audits.save(
                {
                    "logId": f"AUD-{uuid.uuid4().hex[:8].upper()}",
                    "actor": saved["email"],
                    "action": "ADMIN_PASSWORD_CHANGED",
                    "targetId": saved["userId"],
                    "details": "Administrator updated password via /auth/change-password",
                    "createdAt": now_iso,
                }
            )

        token = create_access_token(
            user_id=saved["userId"],
            email=saved["email"],
            full_name=saved["fullName"],
            role=saved["role"],
            must_change_password=False,
        )
        return {"token": token, "tokenType": "Bearer", "user": self.to_profile(saved)}

    def forgot_password(self, email: str) -> dict:
        clean_email = email.strip().lower()
        out = {
            "message": "If an account exists for this email, a password reset code has been generated."
        }
        user = self.users.find_by_email(clean_email)
        if user:
            code = uuid.uuid4().hex[:6].upper()
            expires = datetime.now(timezone.utc) + timedelta(minutes=15)
            user["resetTokenHash"] = hash_password(code)
            user["resetTokenExpiresAt"] = expires.isoformat().replace("+00:00", "Z")
            self.users.save(user)

            self.sns.publish(
                "system-events",
                "PASSWORD_RESET_REQUESTED",
                "MOVIE MAGIC Password Reset Request",
                f"A password reset code was generated for user {user['userId']}",
            )
            if self.config.get("TESTING", False) or not self.config.get(
                "AWS_SNS_ENABLED", False
            ):
                out["resetTokenPreview"] = code
        return out

    def reset_password(self, email: str, reset_token: str, new_password: str) -> dict:
        clean_email = email.strip().lower()
        user = self.users.find_by_email(clean_email)
        if not user:
            raise ApiError(400, "Invalid reset request.")

        expires_raw = user.get("resetTokenExpiresAt")
        token_hash = user.get("resetTokenHash")
        if not token_hash or not expires_raw:
            raise ApiError(400, "Invalid or expired password reset code.")

        try:
            expires_dt = datetime.fromisoformat(expires_raw.replace("Z", "+00:00"))
        except ValueError:
            raise ApiError(400, "Invalid or expired password reset code.")

        if expires_dt < datetime.now(timezone.utc) or not verify_password(
            reset_token.strip().upper(), token_hash
        ):
            raise ApiError(400, "Invalid or expired password reset code.")

        user["passwordHash"] = hash_password(new_password)
        user.pop("resetTokenHash", None)
        user.pop("resetTokenExpiresAt", None)
        user["mustChangePassword"] = False
        self.users.save(user)
        return {"message": "Password reset successful. You can now sign in."}

    def get_profile(self, email: str) -> dict:
        user = self.users.find_by_email(email)
        if not user:
            raise ApiError(404, "User not found.")
        return self.to_profile(user)

    def update_profile(self, email: str, full_name: str, phone: str | None = None) -> dict:
        user = self.users.find_by_email(email)
        if not user:
            raise ApiError(404, "User not found.")
        user["fullName"] = full_name.strip()
        if phone is not None:
            user["phone"] = phone.strip() or None
        saved = self.users.save(user)
        return self.to_profile(saved)

    @staticmethod
    def to_profile(u: dict) -> dict:
        return {
            "id": u["userId"],
            "username": u.get("username"),
            "fullName": u.get("fullName"),
            "email": u.get("email"),
            "phone": u.get("phone"),
            "role": u.get("role", "ROLE_USER"),
            "mustChangePassword": bool(u.get("mustChangePassword", False)),
        }
