import time


def test_hold_expiration_releases_seats_and_returns_410_on_confirm(aws_mock_env, client):
    show_key = "mov-101__tht-hyd-01__2026-12-25__10:30AM"
    res = client.post(
        "/api/v1/bookings/holds",
        json={
            "showtimeKey": show_key,
            "movieId": "mov-101",
            "theatreId": "tht-hyd-01",
            "date": "2026-12-25",
            "showtime": "10:30 AM",
            "seatIds": ["B3", "B4"],
            "expectedTotalAmount": 360,
        },
    )
    assert res.status_code == 201
    draft_id = res.get_json()["bookingDraftId"]

    past = int(time.time()) - 10
    b_repo = aws_mock_env.extensions["repos"]["bookings"]
    booking = b_repo.find_booking(draft_id)
    booking["holdTtlEpoch"] = past
    booking["holdExpiresAt"] = "2020-01-01T00:00:00Z"
    b_repo.save_booking(booking)

    for sid in ("B3", "B4"):
        b_repo.seats.update_item(
            Key={"showtimeKey": show_key, "seatId": sid},
            UpdateExpression="SET ttlEpoch = :past",
            ExpressionAttributeValues={":past": past},
        )

    assert client.post(f"/api/v1/bookings/{draft_id}/confirm").status_code == 410

    rehold = client.post(
        "/api/v1/bookings/holds",
        json={
            "showtimeKey": show_key,
            "movieId": "mov-101",
            "theatreId": "tht-hyd-01",
            "date": "2026-12-25",
            "showtime": "10:30 AM",
            "seatIds": ["B3"],
            "expectedTotalAmount": 180,
        },
    )
    assert rehold.status_code == 201


def test_release_hold_delete_releases_seats_and_tracks_cloudwatch(client):
    show_key = "mov-106__tht-blr-01__2026-12-25__01:30PM"
    hold = client.post(
        "/api/v1/bookings/holds",
        json={
            "showtimeKey": show_key,
            "movieId": "mov-106",
            "theatreId": "tht-blr-01",
            "date": "2026-12-25",
            "showtime": "01:30 PM",
            "seatIds": ["J1"],
            "expectedTotalAmount": 420,
        },
    )
    assert hold.status_code == 201
    draft_id = hold.get_json()["bookingDraftId"]

    rel = client.delete(f"/api/v1/bookings/{draft_id}")
    assert rel.status_code == 200
    assert rel.get_json()["status"] == "CANCELLED"

    avail = client.get(f"/api/v1/shows/{show_key}/seats").get_json()
    assert "J1" not in avail["lockedSeatIds"]
    assert "J1" not in avail["bookedSeatIds"]

    cw_snapshot = client.get("/api/v1/health").get_json()["monitoring"]
    assert cw_snapshot["totalRequests"] >= 3


def test_error_handlers_404_and_405(client):
    assert client.get("/api/v1/does-not-exist").status_code == 404
    assert client.post("/api/v1/health").status_code == 405
