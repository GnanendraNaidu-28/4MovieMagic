from flask import Blueprint, current_app, jsonify, request

theatres_bp = Blueprint("theatres", __name__, url_prefix="/api/v1")


@theatres_bp.get("/theatres")
def list_theatres():
    repo = current_app.extensions["repos"]["theatres"]
    city = request.args.get("city")
    rows = repo.list_theatres(city)
    out = []
    for t in rows:
        csv = t.get("showtimesCsv") or ""
        out.append(
            {
                "id": t["id"],
                "name": t["name"],
                "city": t["city"],
                "area": t["area"],
                "screenName": t["screenName"],
                "showtimes": [s.strip() for s in csv.split(",") if s.strip()],
                "showtimesCsv": csv,
            }
        )
    out.sort(key=lambda x: x["id"])
    return jsonify(out)


@theatres_bp.get("/screens")
def list_screens():
    repo = current_app.extensions["repos"]["theatres"]
    theatre_id = request.args.get("theatreId")
    if theatre_id and theatre_id.strip():
        return jsonify(repo.list_screens_by_theatre(theatre_id.strip()))
    return jsonify(repo.list_all_screens())


@theatres_bp.get("/showtimes")
def list_showtimes():
    repo = current_app.extensions["repos"]["theatres"]
    movie_id = request.args.get("movieId")
    theatre_id = request.args.get("theatreId")
    rows = repo.list_showtimes(movie_id=movie_id, theatre_id=theatre_id)
    rows.sort(key=lambda s: int(s.get("id", 0)) if str(s.get("id", "")).isdigit() else 0)
    return jsonify(rows)
