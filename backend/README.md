# MOVIE MAGIC — Python Flask Backend

Python 3 + Flask 3 REST API using **Boto3** for **Amazon DynamoDB** (13 tables), **Amazon SNS**, **Amazon CloudWatch**, and **Amazon S3**.

## Structure

- `app/__init__.py` — Flask application factory, CORS, request telemetry, Blueprints, and catalog seeding
- `app/config.py` — `APP_MODE=local` vs `APP_MODE=aws` configuration
- `app/aws/` — Boto3 adapters (`dynamodb.py`, `sns.py`, `cloudwatch.py`, `s3.py`)
- `app/models/` — Seat catalog & snack category schemas (`entities.py`)
- `app/repositories/` — Pure Boto3 DynamoDB repositories (`user_repo.py`, `catalog_repo.py`, `booking_repo.py`, `ops_repo.py`)
- `app/services/` — Business logic & initial catalog seeder (`seeder.py`)
- `app/routes/` — Flask Blueprints (`auth.py`, `movies.py`, `theatres.py`, `bookings.py`, `snacks.py`, `admin.py`, `health.py`)
- `app/security/` — BCrypt hashing, PyJWT RBAC + initial password-change enforcement, rate limiter
- `tests/` — `pytest` + `moto` automated test suite

## Run Locally (with DynamoDB Local on port 8000)

```powershell
.venv\Scripts\python.exe run.py
```

## Run Production WSGI on Amazon EC2

```bash
.venv/bin/gunicorn -c gunicorn.conf.py wsgi:application
```

## Run Tests

```powershell
.venv\Scripts\python.exe -m pytest tests -v
```
