from flask import Blueprint, current_app, g, jsonify, request
from app.security.jwt_auth import require_admin
from app.utils.errors import ApiError
from app.utils.validators import get_json_body, require_str

movies_bp = Blueprint("movies", __name__, url_prefix="/api/v1")


@movies_bp.get("/movies")
def list_movies():
    svc = current_app.extensions["services"]["movie"]
    return jsonify(
        svc.list_movies(
            search=request.args.get("search"),
            status=request.args.get("status"),
            language=request.args.get("language"),
            genre=request.args.get("genre"),
        )
    )


@movies_bp.get("/movies/<movie_id>")
def get_movie(movie_id: str):
    svc = current_app.extensions["services"]["movie"]
    return jsonify(svc.get_movie(movie_id))


@movies_bp.post("/admin/movies")
@movies_bp.post("/movies")
@require_admin()
def create_movie():
    data = get_json_body()
    svc = current_app.extensions["services"]["movie"]
    admin_svc = current_app.extensions["services"]["admin"]
    created = svc.create_movie(data)
    admin_svc.record_audit(g.current_user["sub"], "MOVIE_CREATED", created["id"], created["title"])
    return jsonify(created), 201


@movies_bp.put("/admin/movies/<movie_id>")
@movies_bp.put("/movies/<movie_id>")
@require_admin()
def update_movie(movie_id: str):
    data = get_json_body()
    svc = current_app.extensions["services"]["movie"]
    admin_svc = current_app.extensions["services"]["admin"]
    updated = svc.update_movie(movie_id, data)
    admin_svc.record_audit(g.current_user["sub"], "MOVIE_UPDATED", updated["id"], updated["title"])
    return jsonify(updated)


@movies_bp.patch("/admin/movies/<movie_id>/status")
@movies_bp.patch("/movies/<movie_id>/status")
@require_admin()
def update_movie_status(movie_id: str):
    data = get_json_body()
    status = require_str(data, "status", "Movie status")
    svc = current_app.extensions["services"]["movie"]
    admin_svc = current_app.extensions["services"]["admin"]
    updated = svc.update_status(movie_id, status)
    admin_svc.record_audit(g.current_user["sub"], "MOVIE_STATUS_UPDATED", updated["id"], updated["status"])
    return jsonify(updated)


@movies_bp.delete("/admin/movies/<movie_id>")
@movies_bp.delete("/movies/<movie_id>")
@require_admin()
def delete_movie(movie_id: str):
    svc = current_app.extensions["services"]["movie"]
    admin_svc = current_app.extensions["services"]["admin"]
    svc.delete_movie(movie_id)
    admin_svc.record_audit(g.current_user["sub"], "MOVIE_DELETED", movie_id, "Deleted movie")
    return jsonify({"deletedId": movie_id, "message": "Movie deleted successfully."})


@movies_bp.post("/admin/movies/import-merge")
@require_admin()
def import_merge_movies():
    data = get_json_body()
    entries = data.get("movies")
    if not isinstance(entries, list) or not entries:
        raise ApiError(400, "movies list is required.")
    svc = current_app.extensions["services"]["movie"]
    admin_svc = current_app.extensions["services"]["admin"]
    res = svc.import_merge(entries)
    admin_svc.record_audit(g.current_user["sub"], "MOVIES_IMPORTED", "catalog", f"added={res['addedCount']}")
    return jsonify(res)
