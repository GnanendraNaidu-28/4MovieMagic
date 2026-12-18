from flask import Blueprint, current_app, g, jsonify, request
from app.security.jwt_auth import require_admin
from app.utils.validators import get_json_body

admin_bp = Blueprint("admin", __name__, url_prefix="/api/v1/admin")


@admin_bp.get("/dashboard")
@require_admin()
def dashboard():
    return jsonify(current_app.extensions["services"]["admin"].get_dashboard_overview())


@admin_bp.get("/bookings")
@require_admin()
def list_bookings():
    status = request.args.get("status")
    return jsonify(current_app.extensions["services"]["admin"].list_bookings(status))


@admin_bp.patch("/bookings/<draft_id>/status")
@require_admin()
def update_booking_status(draft_id: str):
    data = get_json_body()
    return jsonify(
        current_app.extensions["services"]["admin"].update_booking_status(
            draft_id,
            data.get("status", "CANCELLED"),
            data.get("reason", ""),
            g.current_user["sub"],
        )
    )


@admin_bp.get("/customers")
@require_admin()
def list_customers():
    return jsonify(current_app.extensions["services"]["admin"].list_customers())


@admin_bp.get("/analytics")
@require_admin()
def analytics():
    return jsonify(current_app.extensions["services"]["admin"].get_analytics())


@admin_bp.get("/notifications")
@require_admin()
def notifications():
    return jsonify(current_app.extensions["services"]["admin"].list_notifications())


@admin_bp.post("/notifications/test")
@require_admin()
def send_notification():
    data = get_json_body()
    ntf = current_app.extensions["services"]["admin"].send_admin_notification(
        data.get("topic", "admin-alerts"),
        data.get("subject", "Admin Alert"),
        data.get("message", "Test alert from MOVIE MAGIC Admin Console"),
        g.current_user["sub"],
    )
    return jsonify(ntf), 201


@admin_bp.get("/audit-logs")
@require_admin()
def audit_logs():
    return jsonify(current_app.extensions["services"]["admin"].list_audit_logs())


@admin_bp.get("/settings")
@require_admin()
def get_settings():
    return jsonify(current_app.extensions["services"]["admin"].get_settings())


@admin_bp.put("/settings")
@require_admin()
def update_settings():
    data = get_json_body()
    return jsonify(
        current_app.extensions["services"]["admin"].update_settings(data, g.current_user["sub"])
    )


@admin_bp.post("/theatres")
@require_admin()
def create_theatre():
    data = get_json_body()
    return jsonify(
        current_app.extensions["services"]["admin"].save_theatre(None, data, g.current_user["sub"])
    ), 201


@admin_bp.put("/theatres/<theatre_id>")
@require_admin()
def update_theatre(theatre_id: str):
    data = get_json_body()
    return jsonify(
        current_app.extensions["services"]["admin"].save_theatre(
            theatre_id, data, g.current_user["sub"]
        )
    )


@admin_bp.delete("/theatres/<theatre_id>")
@require_admin()
def delete_theatre(theatre_id: str):
    current_app.extensions["services"]["admin"].delete_theatre(theatre_id, g.current_user["sub"])
    return jsonify({"deletedId": theatre_id})


@admin_bp.post("/showtimes")
@require_admin()
def create_showtime():
    data = get_json_body()
    return jsonify(
        current_app.extensions["services"]["admin"].create_showtime(data, g.current_user["sub"])
    ), 201


@admin_bp.delete("/showtimes/<key_or_id>")
@require_admin()
def delete_showtime(key_or_id: str):
    current_app.extensions["services"]["admin"].delete_showtime(key_or_id, g.current_user["sub"])
    return jsonify({"deletedId": key_or_id})


@admin_bp.post("/snacks")
@require_admin()
def create_snack():
    data = get_json_body()
    return jsonify(
        current_app.extensions["services"]["admin"].save_snack(None, data, g.current_user["sub"])
    ), 201


@admin_bp.put("/snacks/<snack_id>")
@require_admin()
def update_snack(snack_id: str):
    data = get_json_body()
    return jsonify(
        current_app.extensions["services"]["admin"].save_snack(snack_id, data, g.current_user["sub"])
    )


@admin_bp.delete("/snacks/<snack_id>")
@require_admin()
def delete_snack(snack_id: str):
    current_app.extensions["services"]["admin"].delete_snack(snack_id, g.current_user["sub"])
    return jsonify({"deletedId": snack_id})


@admin_bp.post("/seats/release")
@require_admin()
def release_seats():
    data = get_json_body()
    return jsonify(
        current_app.extensions["services"]["admin"].release_held_seats(
            str(data.get("showtimeKey", "")),
            data.get("seatIds") or [],
            g.current_user["sub"],
        )
    )


@admin_bp.post("/media/upload")
@require_admin()
def upload_media():
    file_storage = request.files.get("file")
    folder = request.form.get("folder", "posters")
    media_svc = current_app.extensions["services"]["media"]
    host_url = request.host_url.rstrip("/") if request.host_url else None
    result = media_svc.upload_image(file_storage, folder=folder, request_host_url=host_url)
    current_app.extensions["services"]["admin"].record_audit(
        g.current_user["sub"], "MEDIA_UPLOADED", result["key"], result["storage"]
    )
    return jsonify(result)
