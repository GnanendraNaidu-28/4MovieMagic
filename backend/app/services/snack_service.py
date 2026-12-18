from datetime import datetime, timezone
import logging
from app.models.entities import SNACK_CATEGORIES
from app.utils.errors import ApiError
from app.utils.validators import safe_int

log = logging.getLogger("moviemagic.snacks")


class SnackService:
    def __init__(self, snack_repo, booking_repo, settings_repo, booking_service):
        self.snack_repo = snack_repo
        self.booking_repo = booking_repo
        self.settings_repo = settings_repo
        self.booking_service = booking_service

    def get_categories(self) -> list[dict]:
        return list(SNACK_CATEGORIES)

    def get_snacks(self, category_id: str | None = None) -> list[dict]:
        return self.snack_repo.list_snacks(category_id)

    def get_booking_snacks(self, draft_id: str) -> dict:
        booking = self._find_booking(draft_id, require_mutable=False)
        order = self.booking_repo.find_snack_order(draft_id)
        return self._to_response(booking, order, "Booking snacks retrieved.")

    def save_booking_snacks(self, draft_id: str, items_input: list[dict]) -> dict:
        self.booking_service.expire_stale_booking_holds()
        booking = self._find_booking(draft_id, require_mutable=True)

        merged: dict[str, int] = {}
        for item in items_input or []:
            if not isinstance(item, dict) or not item.get("snackId"):
                continue
            sid = str(item["snackId"]).strip()
            qty = safe_int(item.get("quantity"), 0)
            if qty < 0:
                raise ApiError(400, f"Quantity cannot be negative for {sid}")
            if qty == 0:
                continue
            merged[sid] = merged.get(sid, 0) + qty

        order_items = []
        snacks_subtotal = 0
        for sid, qty in merged.items():
            snack = self.snack_repo.find_by_id(sid)
            if not snack:
                raise ApiError(404, f"Snack '{sid}' does not exist.")
            if not snack.get("available", True):
                raise ApiError(409, f"{snack['name']} is currently unavailable.")
            unit_price = int(snack["price"])
            line_total = unit_price * qty
            snacks_subtotal += line_total
            order_items.append(
                {
                    "snackId": snack["id"],
                    "snackName": snack["name"],
                    "categoryId": snack["categoryId"],
                    "unitPrice": unit_price,
                    "quantity": qty,
                    "lineTotal": line_total,
                }
            )

        now_iso = datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")
        order = self.booking_repo.save_snack_order(
            {
                "bookingDraftId": draft_id,
                "items": order_items,
                "snacksSubtotal": snacks_subtotal,
                "updatedAt": now_iso,
            }
        )

        # Preserve convenience fee / tax policies from settings
        seats = booking.get("seatIds") or []
        settings = self.settings_repo.get()
        ticket_amt = int(booking.get("ticketAmount", 0))
        conv_per = max(0, int(settings.get("convenienceFeePerTicket", 0)))
        tax_pct = max(0, int(settings.get("taxPercent", 0)))
        convenience_fee = conv_per * len(seats)
        tax_amount = (
            round((ticket_amt + convenience_fee) * (tax_pct / 100.0)) if tax_pct > 0 else 0
        )

        booking["snacksAmount"] = snacks_subtotal
        booking["convenienceFee"] = convenience_fee
        booking["taxAmount"] = tax_amount
        booking["totalAmount"] = ticket_amt + snacks_subtotal + convenience_fee + tax_amount
        self.booking_repo.save_booking(booking)

        log.info(
            "Updated snacks draftId=%s items=%d snacksSubtotal=%d total=%d",
            draft_id,
            len(order_items),
            snacks_subtotal,
            booking["totalAmount"],
        )
        return self._to_response(booking, order, "Snacks & beverages saved to booking.")

    def clear_booking_snacks(self, draft_id: str) -> dict:
        return self.save_booking_snacks(draft_id, [])

    def _find_booking(self, draft_id: str, *, require_mutable: bool) -> dict:
        booking = self.booking_repo.find_booking(draft_id)
        if not booking:
            raise ApiError(404, f"Booking draft '{draft_id}' not found.")
        if require_mutable:
            st = booking.get("status")
            if st == "CONFIRMED":
                raise ApiError(409, "Confirmed bookings cannot modify snacks.")
            if st in {"CANCELLED", "FAILED"}:
                raise ApiError(409, f"Booking is {st} and cannot be modified.")
            if st == "EXPIRED" or self.booking_service.is_hold_expired(booking):
                booking["status"] = "EXPIRED"
                booking["failureReason"] = "Seat hold expired before snack confirmation."
                self.booking_repo.save_booking(booking)
                self.booking_repo.release_seats_for_draft(booking["showtimeKey"], draft_id)
                raise ApiError(410, "Your seat hold has expired. Please select your seats again.")
        return booking

    @staticmethod
    def _to_response(booking: dict, order: dict | None, message: str) -> dict:
        items = list(order.get("items", [])) if order else []
        return {
            "bookingDraftId": booking["bookingDraftId"],
            "bookingStatus": booking["status"],
            "ticketAmount": int(booking.get("ticketAmount", 0)),
            "snacksAmount": int(booking.get("snacksAmount", 0)),
            "convenienceFee": int(booking.get("convenienceFee", 0)),
            "taxAmount": int(booking.get("taxAmount", 0)),
            "totalAmount": int(booking.get("totalAmount", 0)),
            "items": items,
            "snackItems": items,
            "message": message,
        }
