from flask import Blueprint, current_app, jsonify, request
from app.utils.validators import get_json_body

snacks_bp = Blueprint("snacks", __name__, url_prefix="/api/v1")


@snacks_bp.get("/snacks/categories")
def get_categories():
    svc = current_app.extensions["services"]["snack"]
    return jsonify(svc.get_categories())


@snacks_bp.get("/snacks")
def get_snacks():
    svc = current_app.extensions["services"]["snack"]
    return jsonify(svc.get_snacks(request.args.get("categoryId")))


@snacks_bp.get("/bookings/<draft_id>/snacks")
def get_booking_snacks(draft_id: str):
    svc = current_app.extensions["services"]["snack"]
    return jsonify(svc.get_booking_snacks(draft_id))


@snacks_bp.post("/bookings/<draft_id>/snacks")
def save_booking_snacks(draft_id: str):
    data = get_json_body()
    svc = current_app.extensions["services"]["snack"]
    return jsonify(svc.save_booking_snacks(draft_id, data.get("items") or []))


@snacks_bp.delete("/bookings/<draft_id>/snacks")
def clear_booking_snacks(draft_id: str):
    svc = current_app.extensions["services"]["snack"]
    return jsonify(svc.clear_booking_snacks(draft_id))
