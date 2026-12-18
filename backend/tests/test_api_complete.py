import io
import uuid
import boto3


def _auth_header(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def test_health_and_seeded_dynamodb_catalog(aws_mock_env, client):
    tables = aws_mock_env.extensions["db"].client.list_tables()["TableNames"]
    assert len(tables) == 13
    for logical in [
        "Users",
        "Movies",
        "Theatres",
        "Screens",
        "Showtimes",
        "Seats",
        "Bookings",
        "Snacks",
        "SnackOrders",
        "Watchlists",
        "Notifications",
        "AdminSettings",
        "AuditLogs",
    ]:
        assert f"TestMM_{logical}" in tables

    res = client.get("/api/v1/health")
    assert res.status_code == 200
    health = res.get_json()
    assert health["status"] == "UP"
    assert health["runtime"] == "python-flask"
    assert health["movieCount"] == 26
    assert health["theatreCount"] == 11
    assert health["showtimeCount"] == 176
    assert health["snackCount"] == 23

    movies = client.get("/api/v1/movies").get_json()
    assert len(movies) == 26
    assert sum(1 for m in movies if m["status"] == "now_showing") == 21
    assert sum(1 for m in movies if m["status"] == "upcoming") == 5
    assert client.get("/api/v1/movies/mov-101").get_json()["title"] == "Ramayana: Part One"
    assert client.get("/api/v1/movies/mov-999").status_code == 404

    theatres = client.get("/api/v1/theatres").get_json()
    assert len(theatres) == 11
    assert len({t["city"] for t in theatres}) == 5
    assert len(client.get("/api/v1/screens").get_json()) == 11
    assert len(client.get("/api/v1/showtimes").get_json()) == 176

    cats = client.get("/api/v1/snacks/categories").get_json()
    assert len(cats) == 5
    assert len(client.get("/api/v1/snacks").get_json()) == 23
    assert len(client.get("/api/v1/snacks?categoryId=pizza").get_json()) == 3


def test_customer_auth_rate_limit_password_reset_and_watchlist(client):
    email = f"cust.{uuid.uuid4().hex[:6]}@test.local"
    reg = client.post(
        "/api/v1/auth/register",
        json={"fullName": "Customer One", "email": email, "password": "StrongPass!2026"},
    )
    assert reg.status_code == 201
    token = reg.get_json()["token"]
    assert reg.get_json()["user"]["role"] == "ROLE_USER"

    dup = client.post(
        "/api/v1/auth/register",
        json={"fullName": "Customer One", "email": email, "password": "StrongPass!2026"},
    )
    assert dup.status_code == 409

    me = client.get("/api/v1/users/me", headers=_auth_header(token))
    assert me.status_code == 200
    assert me.get_json()["email"] == email

    upd = client.put(
        "/api/v1/users/me",
        headers=_auth_header(token),
        json={"fullName": "Customer Updated", "phone": "9988776655"},
    )
    assert upd.status_code == 200
    assert upd.get_json()["phone"] == "9988776655"

    w1 = client.post("/api/v1/users/me/watchlist/mov-101", headers=_auth_header(token))
    assert w1.status_code == 200 and w1.get_json()["saved"] is True
    assert "mov-101" in client.get("/api/v1/users/me/watchlist", headers=_auth_header(token)).get_json()

    forgot = client.post("/api/v1/auth/forgot-password", json={"email": email})
    assert forgot.status_code == 200
    code = forgot.get_json()["resetTokenPreview"]
    reset = client.post(
        "/api/v1/auth/reset-password",
        json={"email": email, "resetToken": code, "newPassword": "ResetPass!2026"},
    )
    assert reset.status_code == 200
    assert client.post("/api/v1/auth/login", json={"email": email, "password": "ResetPass!2026"}).status_code == 200

    for _ in range(5):
        r = client.post("/api/v1/auth/login", json={"email": email, "password": "WrongPassword!"})
        assert r.status_code == 401
    blocked = client.post("/api/v1/auth/login", json={"email": email, "password": "WrongPassword!"})
    assert blocked.status_code == 429
    assert blocked.get_json()["code"] == "RATE_LIMITED"


def test_seat_hold_duplicate_prevention_snacks_direct_confirmation_and_cancellation(client):
    reg = client.post(
        "/api/v1/auth/register",
        json={"fullName": "Seat User", "email": "seats@test.local", "password": "Password!123"},
    )
    token = reg.get_json()["token"]

    showtime_key = "mov-101__tht-hyd-01__2026-12-20__05:15PM"
    avail = client.get(f"/api/v1/shows/{showtime_key}/seats").get_json()
    assert avail["pricing"] == {"Regular": 180, "Premium": 260, "Recliner": 420}

    # Regular A1 (180) + Premium E1 (260) + Balcony/Recliner I1 (420) = 860
    hold_payload = {
        "showtimeKey": showtime_key,
        "movieId": "mov-101",
        "theatreId": "tht-hyd-01",
        "date": "2026-12-20",
        "showtime": "05:15 PM",
        "seatIds": ["A1", "E1", "I1"],
        "expectedTotalAmount": 860,
    }
    hold_res = client.post(
        "/api/v1/bookings/holds",
        headers={**_auth_header(token), "Idempotency-Key": "idem-seat-01"},
        json=hold_payload,
    )
    assert hold_res.status_code == 201
    hold_json = hold_res.get_json()
    draft_id = hold_json["bookingDraftId"]
    assert hold_json["totalAmount"] == 860
    assert hold_json["seatCount"] == 3
    assert len(hold_json["seatDetails"]) == 3

    # Idempotent retry
    hold_idem = client.post(
        "/api/v1/bookings/holds",
        headers={**_auth_header(token), "Idempotency-Key": "idem-seat-01"},
        json=hold_payload,
    )
    assert hold_idem.status_code == 201
    assert hold_idem.get_json()["bookingDraftId"] == draft_id

    # Duplicate seat hold blocked
    conflict = client.post(
        "/api/v1/bookings/holds",
        headers={"Idempotency-Key": "idem-seat-02"},
        json={**hold_payload, "seatIds": ["E1"], "expectedTotalAmount": 260},
    )
    assert conflict.status_code == 409
    assert "E1" in conflict.get_json()["conflictedSeats"]

    # Negative snack qty rejected
    assert (
        client.post(
            f"/api/v1/bookings/{draft_id}/snacks",
            json={"items": [{"snackId": "snk-pop-01", "quantity": -1}]},
        ).status_code
        == 400
    )

    # Add 2x Classic Popcorn (180*2=360) => Final = 1220
    snk_res = client.post(
        f"/api/v1/bookings/{draft_id}/snacks",
        json={"items": [{"snackId": "snk-pop-01", "quantity": 2}]},
    )
    assert snk_res.status_code == 200
    assert snk_res.get_json()["snacksAmount"] == 360
    assert snk_res.get_json()["totalAmount"] == 1220

    # Confirm booking directly without payment gateway
    conf_res = client.post(
        f"/api/v1/bookings/{draft_id}/confirm", headers=_auth_header(token)
    )
    assert conf_res.status_code == 200
    conf_json = conf_res.get_json()
    assert conf_json["status"] == "CONFIRMED"
    assert conf_json["confirmationCode"].startswith("MM-")
    assert conf_json["totalAmount"] == 1220

    # Seats are now BOOKED in DynamoDB
    avail_booked = client.get(f"/api/v1/shows/{showtime_key}/seats").get_json()
    assert set(["A1", "E1", "I1"]).issubset(set(avail_booked["bookedSeatIds"]))

    # Customer booking history returns confirmed booking + snacks + seat details
    hist = client.get("/api/v1/users/me/bookings", headers=_auth_header(token))
    assert hist.status_code == 200
    assert hist.get_json()[0]["bookingDraftId"] == draft_id
    assert hist.get_json()[0]["status"] == "CONFIRMED"
    assert hist.get_json()[0]["snackItems"][0]["snackId"] == "snk-pop-01"

    # Cancellation releases BOOKED seats
    cancel = client.post(
        f"/api/v1/bookings/{draft_id}/cancel",
        headers=_auth_header(token),
        json={"reason": "Plan changed"},
    )
    assert cancel.status_code == 200
    assert cancel.get_json()["status"] == "CANCELLED"
    avail_after = client.get(f"/api/v1/shows/{showtime_key}/seats").get_json()
    assert "A1" not in avail_after["bookedSeatIds"]
    assert "A1" not in avail_after["lockedSeatIds"]


def test_admin_rbac_forced_password_change_crud_sns_and_s3(aws_mock_env, client):
    assert client.get("/api/v1/admin/dashboard").status_code == 401

    cust_tok = client.post(
        "/api/v1/auth/register",
        json={"fullName": "Normal Cust", "email": "norm@test.local", "password": "Password!123"},
    ).get_json()["token"]
    assert client.get("/api/v1/admin/dashboard", headers=_auth_header(cust_tok)).status_code == 403

    adm_init = client.post(
        "/api/v1/auth/login", json={"username": "admin", "password": "25AFAIM000"}
    )
    assert adm_init.status_code == 200
    assert adm_init.get_json()["user"]["mustChangePassword"] is True
    init_tok = adm_init.get_json()["token"]

    gate = client.get("/api/v1/admin/dashboard", headers=_auth_header(init_tok))
    assert gate.status_code == 403
    assert gate.get_json()["code"] == "PASSWORD_CHANGE_REQUIRED"

    changed = client.post(
        "/api/v1/auth/change-password",
        headers=_auth_header(init_tok),
        json={"currentPassword": "25AFAIM000", "newPassword": "NewAdminStrong!2026"},
    )
    assert changed.status_code == 200
    assert changed.get_json()["user"]["mustChangePassword"] is False
    adm_tok = changed.get_json()["token"]

    for ep in [
        "dashboard",
        "bookings",
        "customers",
        "analytics",
        "notifications",
        "audit-logs",
        "settings",
    ]:
        assert client.get(f"/api/v1/admin/{ep}", headers=_auth_header(adm_tok)).status_code == 200

    # Payment route must no longer exist
    assert client.get("/api/v1/payments/config").status_code == 404
    assert client.get("/api/v1/admin/payments", headers=_auth_header(adm_tok)).status_code == 404

    m_res = client.post(
        "/api/v1/admin/movies",
        headers=_auth_header(adm_tok),
        json={
            "title": "Pytest Movie",
            "genres": ["Sci-Fi"],
            "language": "English",
            "duration": "2h 10m",
            "releaseDate": "2026-12-22",
            "status": "now_showing",
        },
    )
    assert m_res.status_code == 201
    mid = m_res.get_json()["id"]
    assert (
        client.patch(
            f"/api/v1/admin/movies/{mid}/status",
            headers=_auth_header(adm_tok),
            json={"status": "upcoming"},
        ).get_json()["status"]
        == "upcoming"
    )
    assert client.delete(f"/api/v1/admin/movies/{mid}", headers=_auth_header(adm_tok)).status_code == 200

    t_res = client.post(
        "/api/v1/admin/theatres",
        headers=_auth_header(adm_tok),
        json={
            "name": "Pytest Cineplex",
            "city": "Hyderabad",
            "area": "Madhapur",
            "screenName": "Screen 1",
            "showtimesCsv": "10:00 AM,06:00 PM",
        },
    )
    assert t_res.status_code == 201
    tid = t_res.get_json()["id"]
    st_res = client.post(
        "/api/v1/admin/showtimes",
        headers=_auth_header(adm_tok),
        json={
            "movieId": "mov-101",
            "theatreId": tid,
            "showDate": "2026-12-23",
            "showTime": "06:00 PM",
        },
    )
    assert st_res.status_code == 201
    assert (
        client.delete(
            f"/api/v1/admin/showtimes/{st_res.get_json()['showtimeKey']}",
            headers=_auth_header(adm_tok),
        ).status_code
        == 200
    )
    assert client.delete(f"/api/v1/admin/theatres/{tid}", headers=_auth_header(adm_tok)).status_code == 200

    snk_res = client.post(
        "/api/v1/admin/snacks",
        headers=_auth_header(adm_tok),
        json={
            "name": "Pytest Nachos",
            "categoryId": "snacks",
            "description": "Crispy test nachos",
            "price": 195,
        },
    )
    assert snk_res.status_code == 201
    sid = snk_res.get_json()["id"]
    assert client.delete(f"/api/v1/admin/snacks/{sid}", headers=_auth_header(adm_tok)).status_code == 200

    sns_client = boto3.client("sns", region_name="ap-south-1")
    topic_arn = sns_client.create_topic(Name="moviemagic-admin-alerts-test")["TopicArn"]
    sns_svc = aws_mock_env.extensions["sns"]
    sns_svc.enabled = True
    sns_svc._client = sns_client
    sns_svc.topics["admin-alerts"] = topic_arn

    ntf_res = client.post(
        "/api/v1/admin/notifications/test",
        headers=_auth_header(adm_tok),
        json={"topic": "admin-alerts", "subject": "SNS Live Test", "message": "Hello AWS SNS"},
    )
    assert ntf_res.status_code == 201
    assert ntf_res.get_json()["deliveryStatus"] == "SNS_PUBLISHED"
    assert ntf_res.get_json()["snsMessageId"]

    s3_client = boto3.client("s3", region_name="ap-south-1")
    s3_client.create_bucket(
        Bucket="moviemagic-test-bucket",
        CreateBucketConfiguration={"LocationConstraint": "ap-south-1"},
    )
    media_svc = aws_mock_env.extensions["services"]["media"]
    media_svc.s3_enabled = True
    media_svc.bucket = "moviemagic-test-bucket"
    media_svc._s3 = s3_client

    up_res = client.post(
        "/api/v1/admin/media/upload",
        headers=_auth_header(adm_tok),
        data={"folder": "posters", "file": (io.BytesIO(b"<svg></svg>"), "poster.svg")},
        content_type="multipart/form-data",
    )
    assert up_res.status_code == 200
    assert up_res.get_json()["storage"] == "AMAZON_S3"
