from collections import defaultdict
from datetime import date, datetime, timezone
import uuid
from app.utils.errors import ApiError
from app.utils.validators import safe_int


class AdminService:
    def __init__(
        self,
        *,
        movie_repo,
        theatre_repo,
        booking_repo,
        snack_repo,
        user_repo,
        notification_repo,
        audit_repo,
        settings_repo,
        booking_service,
        sns,
        config: dict,
    ):
        self.movie_repo = movie_repo
        self.theatre_repo = theatre_repo
        self.booking_repo = booking_repo
        self.snack_repo = snack_repo
        self.user_repo = user_repo
        self.notification_repo = notification_repo
        self.audit_repo = audit_repo
        self.settings_repo = settings_repo
        self.booking_service = booking_service
        self.sns = sns
        self.config = config

    def get_dashboard_overview(self) -> dict:
        movies = self.movie_repo.list_all()
        now_showing = sum(1 for m in movies if m.get("status") == "now_showing")
        upcoming = len(movies) - now_showing

        bookings = self.booking_repo.list_all_bookings()
        today_prefix = date.today().isoformat()
        confirmed = sum(1 for b in bookings if b.get("status") == "CONFIRMED")
        active_holds = sum(1 for b in bookings if b.get("status") in {"PENDING", "PENDING_PAYMENT"})
        todays = sum(1 for b in bookings if (b.get("createdAt") or "").startswith(today_prefix))
        total_revenue = sum(
            int(b.get("totalAmount", 0))
            for b in bookings
            if b.get("status") == "CONFIRMED"
        )

        return {
            "totalMovies": len(movies),
            "nowShowingMovies": now_showing,
            "upcomingMovies": upcoming,
            "totalTheatres": len(self.theatre_repo.list_theatres()),
            "totalScreens": len(self.theatre_repo.list_all_screens()),
            "totalShowtimes": len(self.theatre_repo.list_showtimes()),
            "totalCustomers": len(self.user_repo.list_all()),
            "totalBookings": len(bookings),
            "confirmedBookings": confirmed,
            "todaysBookings": todays,
            "activeHolds": active_holds,
            "totalRevenue": total_revenue,
        }

    def list_bookings(self, status_filter: str | None = None) -> list[dict]:
        movies = {m["id"]: m["title"] for m in self.movie_repo.list_all()}
        theatres = {t["id"]: t["name"] for t in self.theatre_repo.list_theatres()}
        users = {u["userId"]: u for u in self.user_repo.list_all()}

        bookings = self.booking_repo.list_all_bookings()
        if status_filter and status_filter.strip().lower() != "all":
            target = status_filter.strip().upper()
            bookings = [b for b in bookings if (b.get("status") or "").upper() == target]

        out = []
        for b in bookings:
            customer = users.get(b.get("userId")) if b.get("userId") else None
            order = self.booking_repo.find_snack_order(b["bookingDraftId"])
            snack_items = list(order.get("items", [])) if order else []
            seats = b.get("seatIds") or [s for s in (b.get("seatIdsCsv") or "").split(",") if s]
            out.append(
                {
                    "bookingDraftId": b["bookingDraftId"],
                    "customerName": customer["fullName"] if customer else "Guest Checkout",
                    "customerEmail": customer["email"] if customer else "—",
                    "movieId": b["movieId"],
                    "movieTitle": movies.get(b["movieId"], b["movieId"]),
                    "theatreId": b["theatreId"],
                    "theatreName": theatres.get(b["theatreId"], b["theatreId"]),
                    "date": b.get("showDate"),
                    "showtime": b.get("showTime"),
                    "seatIds": seats,
                    "snackItems": snack_items,
                    "ticketAmount": int(b.get("ticketAmount", 0)),
                    "snacksAmount": int(b.get("snacksAmount", 0)),
                    "totalAmount": int(b.get("totalAmount", 0)),
                    "status": b.get("status"),
                    "confirmationCode": b.get("confirmationCode"),
                    "createdAt": b.get("createdAt"),
                }
            )
        return out

    def update_booking_status(self, draft_id: str, status: str, reason: str, actor: str) -> dict:
        clean_status = (status or "CANCELLED").strip().upper()
        if clean_status == "CANCELLED":
            self.booking_service.cancel_booking(draft_id, None, True, reason)
        else:
            b = self.booking_repo.find_booking(draft_id)
            if not b:
                raise ApiError(404, "Booking not found.")
            b["status"] = clean_status
            if reason:
                b["failureReason"] = reason
            self.booking_repo.save_booking(b)
        self.record_audit(actor, "BOOKING_STATUS_UPDATED", draft_id, f"status={clean_status}")
        return {"bookingDraftId": draft_id, "status": clean_status}

    def list_customers(self) -> list[dict]:
        bookings = self.booking_repo.list_all_bookings()
        by_user: dict[str, list[dict]] = defaultdict(list)
        for b in bookings:
            if b.get("userId"):
                by_user[str(b["userId"])].append(b)

        rows = []
        for u in self.user_repo.list_all():
            ub = by_user.get(str(u["userId"]), [])
            spend = sum(
                int(b.get("totalAmount", 0))
                for b in ub
                if b.get("status") == "CONFIRMED"
            )
            rows.append(
                {
                    "id": u["userId"],
                    "username": u.get("username"),
                    "fullName": u.get("fullName"),
                    "email": u.get("email"),
                    "role": u.get("role", "ROLE_USER"),
                    "bookingCount": len(ub),
                    "totalSpend": spend,
                    "createdAt": u.get("createdAt"),
                }
            )
        return rows

    def get_analytics(self) -> dict:
        bookings = self.booking_repo.list_all_bookings()
        movies = {m["id"]: m["title"] for m in self.movie_repo.list_all()}
        theatres = {t["id"]: t["name"] for t in self.theatre_repo.list_theatres()}

        rev_movie: dict[str, int] = defaultdict(int)
        rev_theatre: dict[str, int] = defaultdict(int)
        rev_month: dict[str, int] = defaultdict(int)
        count_status: dict[str, int] = defaultdict(int)

        for b in bookings:
            count_status[b.get("status", "UNKNOWN")] += 1
            if b.get("status") == "CONFIRMED":
                amt = int(b.get("totalAmount", 0))
                rev_movie[movies.get(b["movieId"], b["movieId"])] += amt
                rev_theatre[theatres.get(b["theatreId"], b["theatreId"])] += amt
                show_date = b.get("showDate") or ""
                month = show_date[:7] if len(show_date) >= 7 else "Current"
                rev_month[month] += amt

        return {
            "popularMovies": [
                {"label": k, "value": v}
                for k, v in sorted(rev_movie.items(), key=lambda x: -x[1])[:8]
            ],
            "theatrePerformance": [
                {"label": k, "value": v}
                for k, v in sorted(rev_theatre.items(), key=lambda x: -x[1])[:8]
            ],
            "monthlyRevenue": [{"label": k, "value": v} for k, v in rev_month.items()],
            "bookingTrends": [{"label": k, "value": v} for k, v in count_status.items()],
        }

    def list_notifications(self) -> list[dict]:
        return self.notification_repo.list_recent()

    def send_admin_notification(self, topic: str, subject: str, message: str, actor: str) -> dict:
        ntf = self.sns.publish(topic, "ADMIN_DISPATCH", subject, message)
        self.record_audit(actor, "NOTIFICATION_DISPATCHED", ntf["id"], f"topic={topic}")
        return ntf

    def list_audit_logs(self) -> list[dict]:
        return self.audit_repo.list_recent()

    def get_settings(self) -> dict:
        s = self.settings_repo.get()
        return {
            "convenienceFeePerTicket": int(s.get("convenienceFeePerTicket", 0)),
            "taxPercent": int(s.get("taxPercent", 0)),
            "holdTtlSeconds": int(s.get("holdTtlSeconds", 300)),
            "cancellationCutoffHours": int(s.get("cancellationCutoffHours", 2)),
            "databaseMode": self.config.get("DATABASE_MODE", "dynamodb-local"),
            "dynamoDbEnabled": True,
            "snsEnabled": bool(self.config.get("AWS_SNS_ENABLED", False)),
            "cloudWatchEnabled": bool(self.config.get("AWS_CLOUDWATCH_ENABLED", False)),
            "s3Enabled": bool(self.config.get("AWS_S3_ENABLED", False)),
        }

    def update_settings(self, body: dict, actor: str) -> dict:
        s = self.settings_repo.get()
        if "convenienceFeePerTicket" in body:
            s["convenienceFeePerTicket"] = max(0, safe_int(body.get("convenienceFeePerTicket"), 0))
        if "taxPercent" in body:
            s["taxPercent"] = max(0, min(30, safe_int(body.get("taxPercent"), 0)))
        if "holdTtlSeconds" in body:
            s["holdTtlSeconds"] = max(60, min(1800, safe_int(body.get("holdTtlSeconds"), 300)))
        if "cancellationCutoffHours" in body:
            s["cancellationCutoffHours"] = max(
                0, min(48, safe_int(body.get("cancellationCutoffHours"), 2))
            )
        self.settings_repo.save(s)
        self.record_audit(actor, "SETTINGS_UPDATED", "platform", "Updated booking & policy settings")
        return self.get_settings()

    def save_theatre(self, theatre_id: str | None, body: dict, actor: str) -> dict:
        tid = (
            theatre_id.strip()
            if theatre_id and theatre_id.strip()
            else ((body.get("id") or "").strip() or f"tht-{uuid.uuid4().hex[:6]}")
        )
        name = self._req(body.get("name"), "Theatre name")
        city = self._req(body.get("city"), "City")
        area = self._req(body.get("area"), "Area")
        screen_name = self._req(body.get("screenName"), "Screen name")
        showtimes_csv = self._req(body.get("showtimesCsv"), "Showtimes CSV")

        saved = self.theatre_repo.save_theatre(
            {
                "id": tid,
                "theatreId": tid,
                "name": name,
                "city": city,
                "area": area,
                "screenName": screen_name,
                "showtimesCsv": showtimes_csv,
            }
        )
        self.theatre_repo.save_screen(
            {
                "screenId": f"scr-{tid}",
                "theatreId": tid,
                "name": screen_name,
                "totalSeats": 124,
                "pricingTiers": {"Regular": 180, "Premium": 260, "Recliner": 420},
            }
        )
        self.record_audit(actor, "THEATRE_SAVED", saved["id"], saved["name"])
        return saved

    def delete_theatre(self, theatre_id: str, actor: str) -> None:
        if not self.theatre_repo.find_theatre(theatre_id):
            raise ApiError(404, "Theatre not found.")
        self.theatre_repo.delete_theatre(theatre_id)
        self.record_audit(actor, "THEATRE_DELETED", theatre_id, "Removed theatre")

    def create_showtime(self, body: dict, actor: str) -> dict:
        movie_id = self._req(body.get("movieId"), "movieId")
        theatre_id = self._req(body.get("theatreId"), "theatreId")
        show_date = self._req(body.get("showDate"), "showDate")
        show_time = self._req(body.get("showTime"), "showTime")
        key = f"{movie_id}__{theatre_id}__{show_date}__{show_time.replace(' ', '')}"

        existing = self.theatre_repo.find_showtime(key)
        all_st = self.theatre_repo.list_showtimes()
        next_num = (
            existing["id"]
            if existing and "id" in existing
            else (max((safe_int(s.get("id"), 0) for s in all_st), default=0) + 1)
        )
        saved = self.theatre_repo.save_showtime(
            {
                "id": next_num,
                "showtimeKey": key,
                "movieId": movie_id,
                "theatreId": theatre_id,
                "screenId": f"scr-{theatre_id}",
                "showDate": show_date,
                "showTime": show_time,
                "regularPrice": safe_int(body.get("regularPrice"), 180),
                "premiumPrice": safe_int(body.get("premiumPrice"), 260),
                "reclinerPrice": safe_int(body.get("reclinerPrice"), 420),
            }
        )
        self.record_audit(actor, "SHOWTIME_CREATED", key, f"{show_date} {show_time}")
        return saved

    def delete_showtime(self, key_or_id: str, actor: str) -> None:
        if not self.theatre_repo.delete_showtime(key_or_id):
            raise ApiError(404, "Showtime not found.")
        self.record_audit(actor, "SHOWTIME_DELETED", str(key_or_id), "Deleted showtime")

    def save_snack(self, snack_id: str | None, body: dict, actor: str) -> dict:
        sid = (
            snack_id.strip()
            if snack_id and snack_id.strip()
            else ((body.get("id") or "").strip() or f"snk-{uuid.uuid4().hex[:6]}")
        )
        existing = self.snack_repo.find_by_id(sid)
        name = self._req(body.get("name"), "Snack name")
        category_id = self._req(body.get("categoryId"), "Category")
        description = self._req(body.get("description"), "Description")

        display_order = (
            int(existing["displayOrder"])
            if existing and existing.get("displayOrder")
            else len(self.snack_repo.list_snacks()) + 1
        )
        saved = self.snack_repo.save(
            {
                "id": sid,
                "snackId": sid,
                "name": name,
                "categoryId": category_id,
                "description": description,
                "price": safe_int(body.get("price"), 100),
                "imageUrl": (body.get("imageUrl") or "images/snacks/classic-popcorn.jpg").strip(),
                "fallbackImageUrl": (
                    (existing or {}).get("fallbackImageUrl") or "images/snacks/fallback-snack.svg"
                ),
                "servingInfo": (body.get("servingInfo") or "Standard Serve").strip(),
                "veg": bool(body.get("veg", True)),
                "popular": bool((existing or {}).get("popular", False)),
                "available": bool(body.get("available", True)),
                "tag": (existing or {}).get("tag") or "Cinema Fresh",
                "displayOrder": display_order,
            }
        )
        self.record_audit(actor, "SNACK_SAVED", saved["id"], saved["name"])
        return saved

    def delete_snack(self, snack_id: str, actor: str) -> None:
        if not self.snack_repo.find_by_id(snack_id):
            raise ApiError(404, "Snack not found.")
        self.snack_repo.delete(snack_id)
        self.record_audit(actor, "SNACK_DELETED", snack_id, "Deleted snack product")

    def release_held_seats(self, showtime_key: str, seat_ids: list[str] | None, actor: str) -> dict:
        released = self.booking_repo.mark_seats_released(showtime_key, seat_ids)
        self.record_audit(actor, "SEATS_RELEASED", showtime_key, f"releasedCount={released}")
        return {"showtimeKey": showtime_key, "releasedCount": released}

    def record_audit(self, actor: str | None, action: str, target_id: str, details: str) -> dict:
        now_iso = datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")
        return self.audit_repo.save(
            {
                "logId": f"AUD-{uuid.uuid4().hex[:8].upper()}",
                "actor": actor or "admin",
                "action": action,
                "targetId": target_id,
                "details": details,
                "createdAt": now_iso,
            }
        )

    @staticmethod
    def _req(val, label: str) -> str:
        if val is None or not str(val).strip():
            raise ApiError(400, f"{label} is required.")
        return str(val).strip()
