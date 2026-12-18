from flask import Blueprint, current_app, g, jsonify, request
from app.security.jwt_auth import require_auth
from app.utils.validators import get_json_body, optional_str, require_email, require_str

auth_bp = Blueprint("auth", __name__, url_prefix="/api/v1")


@auth_bp.post("/auth/register")
def register():
    data = get_json_body()
    full_name = require_str(data, "fullName", "Full name", min_len=2, max_len=120)
    email = require_email(data)
    password = require_str(data, "password", "Password", min_len=8, max_len=100)
    phone = optional_str(data, "phone", "", max_len=30)
    svc = current_app.extensions["services"]["auth"]
    return jsonify(svc.register(full_name, email, password, phone)), 201


@auth_bp.post("/auth/login")
def login():
    data = get_json_body()
    identifier = optional_str(data, "username") or optional_str(data, "email")
    password = require_str(data, "password", "Password", min_len=1, max_len=100)
    client_ip = request.headers.get("X-Forwarded-For", request.remote_addr or "127.0.0.1").split(",")[0].strip()
    svc = current_app.extensions["services"]["auth"]
    return jsonify(svc.login(identifier, password, client_ip))


@auth_bp.post("/auth/change-password")
@require_auth
def change_password():
    data = get_json_body()
    current_pwd = require_str(data, "currentPassword", "Current password", min_len=1, max_len=100)
    new_pwd = require_str(data, "newPassword", "New password", min_len=8, max_len=100)
    svc = current_app.extensions["services"]["auth"]
    return jsonify(svc.change_password(g.current_user["sub"], current_pwd, new_pwd))


@auth_bp.post("/auth/forgot-password")
def forgot_password():
    data = get_json_body()
    email = require_email(data)
    svc = current_app.extensions["services"]["auth"]
    return jsonify(svc.forgot_password(email))


@auth_bp.post("/auth/reset-password")
def reset_password():
    data = get_json_body()
    email = require_email(data)
    token = require_str(data, "resetToken", "Reset code", min_len=1, max_len=32)
    new_pwd = require_str(data, "newPassword", "New password", min_len=8, max_len=100)
    svc = current_app.extensions["services"]["auth"]
    return jsonify(svc.reset_password(email, token, new_pwd))


@auth_bp.get("/users/me")
@require_auth
def me():
    svc = current_app.extensions["services"]["auth"]
    return jsonify(svc.get_profile(g.current_user["sub"]))


@auth_bp.put("/users/me")
@require_auth
def update_me():
    data = get_json_body()
    full_name = require_str(data, "fullName", "Full name", min_len=2, max_len=120)
    phone = optional_str(data, "phone", "", max_len=30) if "phone" in data else None
    svc = current_app.extensions["services"]["auth"]
    return jsonify(svc.update_profile(g.current_user["sub"], full_name, phone))
