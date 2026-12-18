from datetime import datetime, timezone
from flask import Blueprint, current_app, jsonify, send_from_directory

health_bp = Blueprint("health", __name__)


@health_bp.get("/api/v1/health")
def health():
    db = current_app.extensions["db"]
    repos = current_app.extensions["repos"]
    cfg = current_app.config
    cw = current_app.extensions["cloudwatch"]

    db_ok, db_detail = db.health_check()
    movies = repos["movies"].list_all()
    theatres = repos["theatres"].list_theatres()
    showtimes = repos["theatres"].list_showtimes()
    snacks = repos["snacks"].list_snacks()

    return jsonify(
        {
            "status": "UP" if db_ok else "DEGRADED",
            "service": "movie-magic-flask-api",
            "runtime": "python-flask",
            "database": "Amazon DynamoDB",
            "databaseMode": cfg.get("DATABASE_MODE", "dynamodb-local"),
            "dynamoEndpoint": cfg.get("DYNAMODB_ENDPOINT") or "AWS Managed DynamoDB",
            "dynamoDetail": db_detail,
            "movieCount": len(movies),
            "theatreCount": len(theatres),
            "showtimeCount": len(showtimes),
            "snackCount": len(snacks),
            "aws": {
                "region": cfg.get("AWS_REGION", "ap-south-1"),
                "dynamodbEnabled": True,
                "snsEnabled": bool(cfg.get("AWS_SNS_ENABLED", False)),
                "cloudwatchEnabled": bool(cfg.get("AWS_CLOUDWATCH_ENABLED", False)),
                "s3Enabled": bool(cfg.get("AWS_S3_ENABLED", False)),
            },
            "monitoring": cw.get_snapshot(),
            "timestamp": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        }
    )


@health_bp.get("/uploads/<path:filename>")
def serve_upload(filename: str):
    return send_from_directory(current_app.config["LOCAL_UPLOAD_DIR"], filename)
