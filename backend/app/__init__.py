import logging
import time

from flask import Flask, g, request
from flask_cors import CORS

from app.aws.cloudwatch import CloudWatchMonitoringService
from app.aws.dynamodb import DynamoDbManager
from app.aws.s3 import S3MediaService
from app.aws.sns import SnsNotificationService

from app.config import load_config

from app.repositories.booking_repo import BookingRepository
from app.repositories.catalog_repo import (
    MovieRepository,
    SnackRepository,
    TheatreRepository,
)
from app.repositories.ops_repo import (
    AuditLogRepository,
    NotificationRepository,
    SettingsRepository,
)
from app.repositories.user_repo import UserRepository

from app.routes.admin import admin_bp
from app.routes.auth import auth_bp
from app.routes.bookings import bookings_bp
from app.routes.health import health_bp
from app.routes.movies import movies_bp
from app.routes.snacks import snacks_bp
from app.routes.theatres import theatres_bp

from app.security.rate_limiter import LoginRateLimiter

from app.services.admin_service import AdminService
from app.services.auth_service import AuthService
from app.services.booking_service import BookingService
from app.services.movie_service import MovieService
from app.services.seeder import seed_all_data
from app.services.snack_service import SnackService

from app.utils.errors import register_error_handlers


def create_app(test_config: dict | None = None) -> Flask:

    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
    )

    cfg = load_config(test_config)

    app = Flask(__name__)
    app.config.update(cfg)

    # CORS Configuration
    CORS(
        app,
        resources={
            r"/api/*": {
                "origins": cfg["CORS_ALLOWED_ORIGINS"]
            }
        },
        supports_credentials=True,
    )

    # Core AWS & Observability Adapters (Boto3)
    db = DynamoDbManager(cfg)
    db.ensure_tables()

    # Repositories
    repos = {
        "db": db,
        "users": UserRepository(db),
        "movies": MovieRepository(db),
        "theatres": TheatreRepository(db),
        "snacks": SnackRepository(db),
        "bookings": BookingRepository(db),
        "notifications": NotificationRepository(db),
        "settings": SettingsRepository(db),
        "audits": AuditLogRepository(db),
    }

    # AWS Services
    cloudwatch = CloudWatchMonitoringService(cfg)
    sns = SnsNotificationService(cfg, repos["notifications"])
    media_svc = S3MediaService(cfg)

    rate_limiter = LoginRateLimiter()

    # Application Services
    movie_svc = MovieService(repos["movies"])

    booking_svc = BookingService(
        repos["bookings"],
        repos["movies"],
        repos["theatres"],
        repos["settings"],
        sns,
        cloudwatch,
        cfg,
    )

    snack_svc = SnackService(
        repos["snacks"],
        repos["bookings"],
        repos["settings"],
        booking_svc,
    )

    auth_svc = AuthService(
        repos["users"],
        repos["audits"],
        sns,
        rate_limiter,
        cfg,
    )

    admin_svc = AdminService(
        movie_repo=repos["movies"],
        theatre_repo=repos["theatres"],
        booking_repo=repos["bookings"],
        snack_repo=repos["snacks"],
        user_repo=repos["users"],
        notification_repo=repos["notifications"],
        audit_repo=repos["audits"],
        settings_repo=repos["settings"],
        booking_service=booking_svc,
        sns=sns,
        config=cfg,
    )

    # Register Application Extensions
    app.extensions["db"] = db
    app.extensions["repos"] = repos
    app.extensions["cloudwatch"] = cloudwatch
    app.extensions["sns"] = sns

    app.extensions["services"] = {
        "auth": auth_svc,
        "movie": movie_svc,
        "booking": booking_svc,
        "snack": snack_svc,
        "admin": admin_svc,
        "media": media_svc,
    }

    # Database Seeding
    if not cfg.get("SKIP_SEED", False):
        seed_all_data(repos, cfg)

    # Blueprint Registration

    # Health and upload routes retain their existing paths.
    app.register_blueprint(health_bp)

    # All application API routes use /api/v1.
    app.register_blueprint(
        auth_bp,
        url_prefix="/api/v1",
    )

    app.register_blueprint(
        movies_bp,
        url_prefix="/api/v1",
    )

    app.register_blueprint(
        theatres_bp,
        url_prefix="/api/v1",
    )

    app.register_blueprint(
        bookings_bp,
        url_prefix="/api/v1",
    )

    app.register_blueprint(
        snacks_bp,
        url_prefix="/api/v1",
    )

    app.register_blueprint(admin_bp)

    # Error Handlers
    register_error_handlers(app)

    # Request Timer
    @app.before_request
    def _start_timer():
        g._req_started_at = time.perf_counter()

    # CloudWatch Request Metrics
    @app.after_request
    def _record_metrics(response):

        started = getattr(
            g,
            "_req_started_at",
            None,
        )

        elapsed_ms = (
            int((time.perf_counter() - started) * 1000)
            if started
            else 0
        )

        if request.path.startswith("/api/"):
            cloudwatch.record_request(
                request.method,
                request.path,
                response.status_code,
                elapsed_ms,
            )

        return response

    return app