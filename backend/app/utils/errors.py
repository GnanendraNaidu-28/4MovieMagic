from datetime import datetime, timezone
from http import HTTPStatus
from flask import jsonify, request


class ApiError(Exception):
    def __init__(
        self,
        status_code: int,
        message: str,
        code: str | None = None,
        conflicted_seats: list[str] | None = None,
    ):
        super().__init__(message)
        self.status_code = status_code
        self.message = message
        self.code = code
        self.conflicted_seats = conflicted_seats


def build_error_payload(
    status_code: int,
    message: str,
    code: str | None = None,
    conflicted_seats: list[str] | None = None,
) -> dict:
    try:
        phrase = HTTPStatus(status_code).phrase
    except ValueError:
        phrase = "Error"
    body: dict = {
        "timestamp": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        "status": status_code,
        "error": phrase,
        "message": message,
        "path": request.path if request else "",
    }
    if code:
        body["code"] = code
    if conflicted_seats is not None:
        body["conflictedSeats"] = conflicted_seats
    return body


def register_error_handlers(app) -> None:
    @app.errorhandler(ApiError)
    def handle_api_error(err: ApiError):
        return (
            jsonify(
                build_error_payload(
                    err.status_code,
                    err.message,
                    code=err.code,
                    conflicted_seats=err.conflicted_seats,
                )
            ),
            err.status_code,
        )

    @app.errorhandler(404)
    def handle_404(_err):
        return jsonify(build_error_payload(404, "Requested endpoint not found.")), 404

    @app.errorhandler(405)
    def handle_405(_err):
        return jsonify(build_error_payload(405, "Method not allowed.")), 405

    @app.errorhandler(413)
    def handle_413(_err):
        return (
            jsonify(build_error_payload(413, "Uploaded file exceeds 6MB limit.")),
            413,
        )

    @app.errorhandler(Exception)
    def handle_unexpected(err: Exception):
        app.logger.exception("Unhandled error on %s", request.path if request else "")
        cw = app.extensions.get("cloudwatch")
        if cw:
            cw.increment_metric("api.errors.500")
        return (
            jsonify(build_error_payload(500, "An unexpected server error occurred.")),
            500,
        )
