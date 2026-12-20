import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent


def _as_bool(value: str | None, default: bool = False) -> bool:
    if value is None:
        return default
    return str(value).strip().lower() in {"1", "true", "yes", "on"}


def load_config(overrides: dict | None = None) -> dict:
    load_dotenv(BASE_DIR / ".env", override=False)
    app_mode = (os.getenv("APP_MODE") or "local").strip().lower()
    is_aws = app_mode == "aws"
    jwt_secret = os.getenv(
        "JWT_SECRET",
        "" if is_aws else "MovieMagicLocalDevJwtSecretKeyMustBeAtLeast32BytesLong2026!",
    )
    admin_bootstrap_password = os.getenv(
        "ADMIN_BOOTSTRAP_PASSWORD",
        "" if is_aws else "25AFAIM000",
    )

    cors_raw = os.getenv(
        "CORS_ALLOWED_ORIGINS",
        "http://localhost:5500,http://127.0.0.1:5500,http://localhost:8080,http://127.0.0.1:8080",
    )
    cors_origins = [o.strip() for o in cors_raw.split(",") if o.strip()]

    cfg = {
        "APP_MODE": app_mode,
        "DATABASE_MODE": "aws-dynamodb" if is_aws else "dynamodb-local",
        "FLASK_DEBUG": _as_bool(os.getenv("FLASK_DEBUG"), False),
        "SERVER_HOST": os.getenv("SERVER_HOST", "0.0.0.0"),
        "SERVER_PORT": int(os.getenv("SERVER_PORT", "8080")),
        "MAX_CONTENT_LENGTH": 6 * 1024 * 1024,
        "CORS_ALLOWED_ORIGINS": cors_origins,
        "JWT_SECRET": jwt_secret,
        "JWT_EXPIRATION_SECONDS": int(os.getenv("JWT_EXPIRATION_SECONDS", "86400")),
        "ADMIN_BOOTSTRAP_USERNAME": os.getenv("ADMIN_BOOTSTRAP_USERNAME", "admin"),
        "ADMIN_BOOTSTRAP_EMAIL": os.getenv(
            "ADMIN_BOOTSTRAP_EMAIL", "admin@moviemagic.local"
        ),
        "ADMIN_BOOTSTRAP_PASSWORD": admin_bootstrap_password,
        "ADMIN_REQUIRE_PASSWORD_CHANGE": _as_bool(
            os.getenv("ADMIN_REQUIRE_PASSWORD_CHANGE"), True
        ),
        "AWS_REGION": os.getenv("AWS_REGION", "ap-southeast-2"),
        "DYNAMODB_ENDPOINT": (
            ""
            if is_aws and not os.getenv("DYNAMODB_ENDPOINT")
            else os.getenv("DYNAMODB_ENDPOINT", "" if is_aws else "http://localhost:8000")
        ).strip(),
        "DYNAMODB_TABLE_PREFIX": os.getenv("DYNAMODB_TABLE_PREFIX", "MovieMagic_"),
        "DYNAMODB_AUTO_CREATE": _as_bool(os.getenv("DYNAMODB_AUTO_CREATE"), True),
        "AWS_ACCESS_KEY_ID": os.getenv("AWS_ACCESS_KEY_ID", "" if is_aws else "local"),
        "AWS_SECRET_ACCESS_KEY": os.getenv(
            "AWS_SECRET_ACCESS_KEY", "" if is_aws else "local"
        ),
        "AWS_SNS_ENABLED": _as_bool(os.getenv("AWS_SNS_ENABLED"), is_aws),
        "SNS_TOPICS": {
            "booking-confirmations": os.getenv("SNS_TOPIC_BOOKING_CONFIRMATIONS", ""),
            "booking-cancellations": os.getenv("SNS_TOPIC_BOOKING_CANCELLATIONS", ""),
            "admin-alerts": os.getenv("SNS_TOPIC_ADMIN_ALERTS", ""),
            "system-events": os.getenv("SNS_TOPIC_SYSTEM_EVENTS", ""),
        },
        "AWS_CLOUDWATCH_ENABLED": _as_bool(
            os.getenv("AWS_CLOUDWATCH_ENABLED"), is_aws
        ),
        "CLOUDWATCH_NAMESPACE": os.getenv(
            "CLOUDWATCH_NAMESPACE", "MovieMagic/Backend"
        ),
        "CLOUDWATCH_LOG_GROUP": os.getenv(
            "CLOUDWATCH_LOG_GROUP", "/moviemagic/backend"
        ),
        "CLOUDWATCH_LOG_STREAM": os.getenv("CLOUDWATCH_LOG_STREAM", "flask-api"),
        "AWS_S3_ENABLED": _as_bool(os.getenv("AWS_S3_ENABLED"), is_aws),
        "S3_MEDIA_BUCKET": os.getenv("S3_MEDIA_BUCKET", "").strip(),
        "S3_PUBLIC_BASE_URL": os.getenv("S3_PUBLIC_BASE_URL", "").strip(),
        "LOCAL_UPLOAD_DIR": str(
            (BASE_DIR / os.getenv("LOCAL_UPLOAD_DIR", "uploads")).resolve()
        ),
        "PUBLIC_BASE_URL": os.getenv("PUBLIC_BASE_URL", "http://localhost:8080").rstrip(
            "/"
        ),
        "BOOKING_CONVENIENCE_FEE_PER_TICKET": int(
            os.getenv("BOOKING_CONVENIENCE_FEE_PER_TICKET", "0")
        ),
        "BOOKING_TAX_PERCENT": int(os.getenv("BOOKING_TAX_PERCENT", "0")),
        "BOOKING_HOLD_TTL_SECONDS": int(os.getenv("BOOKING_HOLD_TTL_SECONDS", "300")),
        "BOOKING_CANCELLATION_CUTOFF_HOURS": int(
            os.getenv("BOOKING_CANCELLATION_CUTOFF_HOURS", "2")
        ),
        "SKIP_SEED": _as_bool(os.getenv("SKIP_SEED"), False),
    }
    if overrides:
        cfg.update(overrides)
    return cfg
