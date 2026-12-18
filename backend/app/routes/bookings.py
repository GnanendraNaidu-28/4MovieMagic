from flask import Blueprint, current_app, g, jsonify, request
from app.security.jwt_auth import require_auth, resolve_optional_user
from app.utils.validators import get_json_body

bookings_bp = Blueprint("bookings", __name__, url_prefix="/api/v1")


@bookings_bp.get("/shows/<showtime_key>/seats")
def get_show_seats(showtime_key: str):
    svc = current_app.extensions["services"]["booking"]
    return jsonify(svc.get_seat_availability(showtime_key))


@bookings_bp.post("/bookings/holds")
@bookings_bp.post("/bookings")
def create_hold():
    data = get_json_body()
    user = resolve_optional_user()
    user_id = user.get("userId") if user else None
    idem = request.headers.get("Idempotency-Key")
    svc = current_app.extensions["services"]["booking"]
    return jsonify(svc.create_pending_hold(data, idem, user_id)), 201


@bookings_bp.get("/bookings/<draft_id>")
def get_booking(draft_id: str):
    svc = current_app.extensions["services"]["booking"]
    return jsonify(svc.get_booking(draft_id))


@bookings_bp.post("/bookings/<draft_id>/confirm")
def confirm_booking(draft_id: str):
    user = resolve_optional_user()
    user_id = user.get("userId") if user else None
    is_admin = bool(user and user.get("role") == "ROLE_ADMIN")
    svc = current_app.extensions["services"]["booking"]
    return jsonify(svc.confirm_booking(draft_id, user_id, is_admin))


@bookings_bp.delete("/bookings/<draft_id>")
def release_booking_hold(draft_id: str):
    svc = current_app.extensions["services"]["booking"]
    return jsonify(svc.release_hold(draft_id))


@bookings_bp.post("/bookings/<draft_id>/cancel")
def cancel_booking(draft_id: str):
    data = get_json_body()
    user = resolve_optional_user()
    user_id = user.get("userId") if user else None
    is_admin = bool(user and user.get("role") == "ROLE_ADMIN")
    reason = data.get("reason") or "Customer requested cancellation"
    svc = current_app.extensions["services"]["booking"]
    return jsonify(svc.cancel_booking(draft_id, user_id, is_admin, reason))


@bookings_bp.get("/users/me/bookings")
@bookings_bp.get("/bookings/my")
@require_auth
def my_bookings():
    svc = current_app.extensions["services"]["booking"]
    return jsonify(svc.list_bookings_for_user(g.current_user["userId"]))


@bookings_bp.get("/users/me/watchlist")
@require_auth
def my_watchlist():
    user_repo = current_app.extensions["repos"]["users"]
    return jsonify(user_repo.list_watchlist_movie_ids(g.current_user["userId"]))


@bookings_bp.post("/users/me/watchlist/<movie_id>")
@require_auth
def toggle_watchlist(movie_id: str):
    user_repo = current_app.extensions["repos"]["users"]
    saved = user_repo.toggle_watchlist(g.current_user["userId"], movie_id)
    return jsonify({"movieId": movie_id, "saved": saved})
