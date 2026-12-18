from datetime import datetime, timezone
import logging
import time
import uuid
from app.models.entities import SEAT_CATALOG, SEAT_PRICING
from app.utils.errors import ApiError

log = logging.getLogger("moviemagic.booking")


class BookingService:
    def __init__(
        self,
        booking_repo,
        movie_repo,
        theatre_repo,
        settings_repo,
        sns,
        monitoring,
        config: dict,
    ):
        self.booking_repo = booking_repo
        self.movie_repo = movie_repo
        self.theatre_repo = theatre_repo
        self.settings_repo = settings_repo
        self.sns = sns
        self.monitoring = monitoring
        self.config = config

    def get_seat_availability(self, showtime_key: str) -> dict:
        now_epoch = int(time.time())
        seat_records = self.booking_repo.list_seats_for_show(showtime_key)
        booked = []
        locked = []
        for s in seat_records:
            st = (s.get("status") or "").upper()
            if st == "BOOKED":
                booked.append(s["seatId"])
            elif st == "HELD":
                ttl = int(s.get("ttlEpoch") or 0)
                if ttl > 0 and ttl <= now_epoch:
                    self.booking_repo.mark_seats_released(showtime_key, [s["seatId"]])
                else:
                    locked.append(s["seatId"])

        parts = showtime_key.split("__")
        return {
            "showtimeKey": showtime_key,
            "movieId": parts[0] if len(parts) > 0 else "",
            "theatreId": parts[1] if len(parts) > 1 else "",
            "date": parts[2] if len(parts) > 2 else "",
            "showtime": parts[3] if len(parts) > 3 else "",
            "bookedSeatIds": booked,
            "lockedSeatIds": locked,
            "pricing": dict(SEAT_PRICING),
        }

    def create_pending_hold(
        self, data: dict, header_idempotency_key: str | None, user_id: str | None
    ) -> dict:
        idem_key = (
            header_idempotency_key.strip()
            if header_idempotency_key and header_idempotency_key.strip()
            else ((data.get("idempotencyKey") or "").strip() or str(uuid.uuid4()))
        )

        existing = self.booking_repo.find_by_idempotency_key(idem_key)
        if existing:
            return self.to_hold_response(existing, "Existing seat selection draft returned.")

        movie_id = (data.get("movieId") or "").strip()
        theatre_id = (data.get("theatreId") or "").strip()
        showtime_key = (data.get("showtimeKey") or "").strip()
        show_date = (data.get("date") or "").strip()
        show_time = (data.get("showtime") or "").strip()
        raw_seats = data.get("seatIds") or []

        if not movie_id or not theatre_id or not showtime_key or not show_date or not show_time:
            raise ApiError(400, "movieId, theatreId, showtimeKey, date, and showtime are required.")
        if not isinstance(raw_seats, list) or not (1 <= len(raw_seats) <= 8):
            raise ApiError(400, "Select between 1 and 8 seats per booking.")

        if not self.movie_repo.find_by_id(movie_id):
            self.monitoring.increment_metric("booking.failure")
            raise ApiError(404, f"Movie '{movie_id}' does not exist.")
        if not self.theatre_repo.find_theatre(theatre_id):
            self.monitoring.increment_metric("booking.failure")
            raise ApiError(404, f"Theatre '{theatre_id}' does not exist.")

        requested_seats: list[str] = []
        seen = set()
        for raw in raw_seats:
            sid = str(raw or "").strip().upper()
            if sid not in SEAT_CATALOG:
                self.monitoring.increment_metric("booking.failure")
                raise ApiError(400, f"Invalid seat identifier: {raw}")
            if sid in seen:
                self.monitoring.increment_metric("booking.failure")
                raise ApiError(400, f"Duplicate seat in request: {sid}")
            seen.add(sid)
            requested_seats.append(sid)

        server_total = sum(SEAT_CATALOG[sid].price for sid in requested_seats)
        expected_total = data.get("expectedTotalAmount")
        if expected_total is not None and int(expected_total) != server_total:
            self.monitoring.increment_metric("booking.failure")
            raise ApiError(
                400,
                f"Price mismatch detected. Server-verified total is {server_total}.",
            )

        now_epoch = int(time.time())
        settings = self.settings_repo.get()
        conv_per = max(
            int(self.config.get("BOOKING_CONVENIENCE_FEE_PER_TICKET", 0)),
            int(settings.get("convenienceFeePerTicket", 0)),
        )
        tax_pct = max(
            int(self.config.get("BOOKING_TAX_PERCENT", 0)),
            int(settings.get("taxPercent", 0)),
        )
        hold_ttl = int(settings.get("holdTtlSeconds", 0)) or int(
            self.config.get("BOOKING_HOLD_TTL_SECONDS", 300)
        )

        draft_id = f"DRAFT-{uuid.uuid4().hex[:8].upper()}"
        now_dt = datetime.now(timezone.utc)
        expires_epoch = now_epoch + hold_ttl
        expires_iso = (
            datetime.fromtimestamp(expires_epoch, tz=timezone.utc)
            .isoformat()
            .replace("+00:00", "Z")
        )
        created_iso = now_dt.isoformat().replace("+00:00", "Z")

        conv_fee = max(0, conv_per) * len(requested_seats)
        tax_amt = round((server_total + conv_fee) * (tax_pct / 100.0)) if tax_pct > 0 else 0
        final_total = server_total + conv_fee + tax_amt

        booking_item = {
            "bookingDraftId": draft_id,
            "idempotencyKey": idem_key,
            "userId": str(user_id) if user_id else None,
            "showtimeKey": showtime_key,
            "movieId": movie_id,
            "theatreId": theatre_id,
            "showDate": show_date,
            "showTime": show_time,
            "seatIds": requested_seats,
            "seatIdsCsv": ",".join(requested_seats),
            "ticketAmount": server_total,
            "snacksAmount": 0,
            "convenienceFee": conv_fee,
            "taxAmount": tax_amt,
            "totalAmount": final_total,
            "status": "PENDING",
            "holdExpiresAt": expires_iso,
            "holdTtlEpoch": expires_epoch,
            "createdAt": created_iso,
        }

        seat_items = []
        for sid in requested_seats:
            spec = SEAT_CATALOG[sid]
            seat_items.append(
                {
                    "showtimeKey": showtime_key,
                    "seatId": sid,
                    "category": spec.category,
                    "price": spec.price,
                    "bookingDraftId": draft_id,
                    "status": "HELD",
                    "ttlEpoch": expires_epoch,
                    "expiresAt": expires_iso,
                }
            )

        try:
            self.booking_repo.atomic_hold_seats(
                booking=booking_item,
                seat_items=seat_items,
                now_epoch=now_epoch,
            )
        except ApiError as err:
            if err.status_code == 409:
                self.monitoring.increment_metric("booking.seat_conflict")
            raise

        self.monitoring.increment_metric("booking.hold_created")
        log.info(
            "Created PENDING hold draftId=%s showtime=%s seats=%s total=%d",
            draft_id,
            showtime_key,
            requested_seats,
            final_total,
        )
        return self.to_hold_response(
            booking_item,
            "Seats temporarily locked. Review your booking summary to confirm your tickets.",
        )

    def confirm_booking(
        self,
        draft_id: str,
        requester_user_id: str | None = None,
        is_admin: bool = False,
    ) -> dict:
        booking = self.booking_repo.find_booking(draft_id)
        if not booking:
            raise ApiError(404, f"Booking draft '{draft_id}' not found.")

        owner = booking.get("userId")
        if not is_admin and owner and requester_user_id and requester_user_id != owner:
            raise ApiError(403, "You can only confirm your own booking.")

        status = booking.get("status")
        if status == "CONFIRMED":
            return self.to_hold_response(booking, "Booking is already confirmed.")
        if status in {"CANCELLED", "FAILED"}:
            raise ApiError(409, f"Booking is {status} and cannot be confirmed.")
        if status == "EXPIRED" or self.is_hold_expired(booking):
            booking["status"] = "EXPIRED"
            booking["failureReason"] = "Seat hold expired before booking confirmation."
            booking.pop("holdTtlEpoch", None)
            self.booking_repo.save_booking(booking)
            self.booking_repo.release_seats_for_draft(booking["showtimeKey"], draft_id)
            raise ApiError(410, "Your seat hold has expired. Please select your seats again.")

        seats = booking.get("seatIds") or [
            s for s in (booking.get("seatIdsCsv") or "").split(",") if s
        ]
        now_iso = datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")
        conf_code = f"MM-{uuid.uuid4().hex[:8].upper()}"

        tx_booking = dict(booking)
        tx_booking["previousStatus"] = status
        tx_booking["status"] = "CONFIRMED"
        tx_booking["confirmationCode"] = conf_code
        tx_booking["confirmedAt"] = now_iso

        self.booking_repo.confirm_booking_transaction(
            booking=tx_booking,
            seat_ids=seats,
        )

        booking["status"] = "CONFIRMED"
        booking["confirmationCode"] = conf_code
        booking["confirmedAt"] = now_iso
        booking.pop("holdTtlEpoch", None)

        self.monitoring.increment_metric("booking.confirmed")
        self.sns.publish(
            "booking-confirmations",
            "BOOKING_CONFIRMED",
            f"MOVIE MAGIC Booking Confirmed: {draft_id}",
            f"Confirmed booking {draft_id} ({conf_code}) seats={booking.get('seatIdsCsv', '')} total=INR {booking.get('totalAmount', 0)}",
        )
        log.info("Confirmed booking draftId=%s confirmationCode=%s", draft_id, conf_code)
        return self.to_hold_response(booking, "Booking confirmed! Your seats are reserved.")

    def get_booking(self, draft_id: str) -> dict:
        booking = self.booking_repo.find_booking(draft_id)
        if not booking:
            raise ApiError(404, f"Booking draft '{draft_id}' not found.")
        if booking.get("status") in {"PENDING", "PENDING_PAYMENT"} and self.is_hold_expired(booking):
            booking["status"] = "EXPIRED"
            booking["failureReason"] = "Seat hold expired before booking confirmation."
            booking.pop("holdTtlEpoch", None)
            self.booking_repo.save_booking(booking)
            self.booking_repo.release_seats_for_draft(booking["showtimeKey"], draft_id)
        return self.to_hold_response(booking, "Booking summary retrieved.")

    def release_hold(self, draft_id: str) -> dict:
        booking = self.booking_repo.find_booking(draft_id)
        if not booking:
            raise ApiError(404, f"Booking draft '{draft_id}' not found.")
        if booking.get("status") == "CONFIRMED":
            raise ApiError(
                409, "Confirmed bookings cannot be released via hold cancellation."
            )
        booking["status"] = "CANCELLED"
        booking.pop("holdTtlEpoch", None)
        self.booking_repo.save_booking(booking)
        self.booking_repo.release_seats_for_draft(booking["showtimeKey"], draft_id)
        return self.to_hold_response(booking, "Temporary seat hold released.")

    def cancel_booking(
        self,
        draft_id: str,
        requester_user_id: str | None,
        is_admin: bool,
        reason: str | None,
    ) -> dict:
        booking = self.booking_repo.find_booking(draft_id)
        if not booking:
            raise ApiError(404, f"Booking '{draft_id}' not found.")

        owner = booking.get("userId")
        if not is_admin and owner and requester_user_id != owner:
            raise ApiError(403, "You can only cancel your own booking.")

        if booking.get("status") == "CANCELLED":
            return self.to_hold_response(booking, "Booking is already cancelled.")

        booking["status"] = "CANCELLED"
        booking["failureReason"] = (reason or "").strip() or "Cancelled"
        booking.pop("holdTtlEpoch", None)
        self.booking_repo.save_booking(booking)
        self.booking_repo.release_any_seats_for_draft(booking["showtimeKey"], draft_id)

        self.sns.publish(
            "booking-cancellations",
            "BOOKING_CANCELLED",
            f"MOVIE MAGIC Booking Cancelled: {draft_id}",
            f"Booking {draft_id} was cancelled and seats {booking.get('seatIdsCsv', '')} were released.",
        )
        self.monitoring.increment_metric("booking.cancelled")
        return self.to_hold_response(booking, "Booking cancelled and seats released.")

    def list_bookings_for_user(self, user_id: str) -> list[dict]:
        bookings = self.booking_repo.list_by_user(user_id)
        return [self.to_hold_response(b, None) for b in bookings]

    def expire_stale_booking_holds(self) -> int:
        now_epoch = int(time.time())
        expired_count = 0
        for b in self.booking_repo.list_all_bookings():
            if b.get("status") in {"PENDING", "PENDING_PAYMENT"} and self.is_hold_expired(b, now_epoch):
                b["status"] = "EXPIRED"
                b["failureReason"] = "Seat hold expired before confirmation."
                b.pop("holdTtlEpoch", None)
                self.booking_repo.save_booking(b)
                self.booking_repo.release_seats_for_draft(
                    b["showtimeKey"], b["bookingDraftId"]
                )
                expired_count += 1
        return expired_count

    @staticmethod
    def is_hold_expired(booking: dict, now_epoch: int | None = None) -> bool:
        now_ep = now_epoch or int(time.time())
        ttl = booking.get("holdTtlEpoch")
        if ttl is not None:
            return int(ttl) <= now_ep
        exp_iso = booking.get("holdExpiresAt")
        if not exp_iso:
            return False
        try:
            dt = datetime.fromisoformat(exp_iso.replace("Z", "+00:00"))
            return dt.timestamp() <= now_ep
        except ValueError:
            return False

    def to_hold_response(self, b: dict, message: str | None) -> dict:
        seats = b.get("seatIds") or (
            [s for s in (b.get("seatIdsCsv") or "").split(",") if s]
        )
        seat_details = []
        for sid in seats:
            spec = SEAT_CATALOG.get(sid)
            seat_details.append(
                {
                    "seatId": sid,
                    "category": spec.category if spec else "Standard",
                    "price": spec.price if spec else 180,
                }
            )
        order = self.booking_repo.find_snack_order(b["bookingDraftId"])
        snack_items = list(order.get("items", [])) if order else []
        movie = self.movie_repo.find_by_id(b.get("movieId", ""))
        theatre = self.theatre_repo.find_theatre(b.get("theatreId", ""))
        ticket_amt = int(b.get("ticketAmount") or b.get("totalAmount") or 0)
        return {
            "bookingDraftId": b["bookingDraftId"],
            "confirmationCode": b.get("confirmationCode"),
            "idempotencyKey": b.get("idempotencyKey"),
            "userId": b.get("userId"),
            "showtimeKey": b["showtimeKey"],
            "movieId": b["movieId"],
            "movieTitle": movie["title"] if movie else b["movieId"],
            "theatreId": b["theatreId"],
            "theatreName": theatre["name"] if theatre else b["theatreId"],
            "date": b.get("showDate"),
            "showDate": b.get("showDate"),
            "showtime": b.get("showTime"),
            "showTime": b.get("showTime"),
            "seatIds": seats,
            "seatCount": len(seats),
            "seatDetails": seat_details,
            "ticketAmount": ticket_amt,
            "snacksAmount": int(b.get("snacksAmount", 0)),
            "convenienceFee": int(b.get("convenienceFee", 0)),
            "taxAmount": int(b.get("taxAmount", 0)),
            "totalAmount": int(b.get("totalAmount", 0)),
            "status": b.get("status"),
            "holdExpiresAt": b.get("holdExpiresAt"),
            "confirmedAt": b.get("confirmedAt"),
            "snackItems": snack_items,
            "createdAt": b.get("createdAt"),
            "message": message,
        }
