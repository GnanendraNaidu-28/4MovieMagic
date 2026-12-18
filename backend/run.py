import os
from app import create_app

application = create_app()
app = application

if __name__ == "__main__":
    host = app.config.get("SERVER_HOST", "0.0.0.0")
    port = int(app.config.get("SERVER_PORT", 8080))
    use_waitress = (os.getenv("USE_WAITRESS", "true").strip().lower() in {"1", "true", "yes"})
    if use_waitress:
        from waitress import serve

        print(f"Serving MOVIE MAGIC Flask API via Waitress on http://{host}:{port}")
        serve(app, host=host, port=port, threads=8)
    else:
        app.run(host=host, port=port, debug=app.config.get("FLASK_DEBUG", False))
