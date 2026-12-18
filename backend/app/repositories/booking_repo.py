from boto3.dynamodb.conditions import Key
from botocore.exceptions import ClientError
from app.utils.errors import ApiError
from app.utils.serializers import clean_for_dynamo, from_dynamo


def _scan_all(table) -> list[dict]:
    items = []
    resp = table.scan()
    items.extend(resp.get("Items", []))
    while "LastEvaluatedKey" in resp:
        resp = table.scan(ExclusiveStartKey=resp["LastEvaluatedKey"])
        items.extend(resp.get("Items", []))
    return [from_dynamo(x) for x in items]


class BookingRepository:
    def __init__(self, db):
        self.db = db
        self.client = db.client
        self.bookings = db.table("Bookings")
        self.seats = db.table("Seats")
        self.snack_orders = db.table("SnackOrders")

    # Bookings
    def save_booking(self, booking: dict) -> dict:
        doc = clean_for_dynamo(dict(booking))
        self.bookings.put_item(Item=doc)
        return from_dynamo(doc)

    def find_booking(self, draft_id: str) -> dict | None:
        resp = self.bookings.get_item(Key={"bookingDraftId": draft_id})
        item = resp.get("Item")
        return from_dynamo(item) if item else None

    def find_by_idempotency_key(self, idempotency_key: str) -> dict | None:
        if not idempotency_key:
            return None
        resp = self.bookings.query(
            IndexName="IdempotencyIndex",
            KeyConditionExpression=Key("idempotencyKey").eq(idempotency_key),
            Limit=1,
        )
        items = resp.get("Items", [])
        return from_dynamo(items[0]) if items else None

    def list_by_user(self, user_id: str) -> list[dict]:
        resp = self.bookings.query(
            IndexName="UserBookingsIndex",
            KeyConditionExpression=Key("userId").eq(str(user_id)),
            ScanIndexForward=False,
        )
        return [from_dynamo(x) for x in resp.get("Items", [])]

    def list_all_bookings(self) -> list[dict]:
        items = _scan_all(self.bookings)
        items.sort(key=lambda b: b.get("createdAt", ""), reverse=True)
        return items

    # Seats
    def list_seats_for_show(self, showtime_key: str) -> list[dict]:
        resp = self.seats.query(
            KeyConditionExpression=Key("showtimeKey").eq(showtime_key)
        )
        return [from_dynamo(x) for x in resp.get("Items", [])]

    def atomic_hold_seats(
        self,
        *,
        booking: dict,
        seat_items: list[dict],
        now_epoch: int,
    ) -> None:
        """Uses DynamoDB TransactWriteItems + conditional seat put to block concurrent double-booking."""
        seats_table = self.db.table_name("Seats")
        bookings_table = self.db.table_name("Bookings")

        transact_items = [
            {
                "Put": {
                    "TableName": bookings_table,
                    "Item": {
                        k: self._to_av(v) for k, v in clean_for_dynamo(booking).items()
                    },
                    "ConditionExpression": "attribute_not_exists(bookingDraftId)",
                }
            }
        ]
        for s in seat_items:
            transact_items.append(
                {
                    "Put": {
                        "TableName": seats_table,
                        "Item": {
                            k: self._to_av(v) for k, v in clean_for_dynamo(s).items()
                        },
                        "ConditionExpression": "attribute_not_exists(seatId) OR #st = :released OR ttlEpoch < :now",
                        "ExpressionAttributeNames": {"#st": "status"},
                        "ExpressionAttributeValues": {
                            ":released": {"S": "RELEASED"},
                            ":now": {"N": str(now_epoch)},
                        },
                    }
                }
            )

        try:
            self.client.transact_write_items(TransactItems=transact_items)
        except ClientError as ex:
            if ex.response["Error"]["Code"] == "TransactionCanceledException":
                reasons = ex.response.get("CancellationReasons", [])
                conflicted = []
                for idx, seat_item in enumerate(seat_items, start=1):
                    if idx < len(reasons) and reasons[idx].get("Code") == "ConditionalCheckFailed":
                        conflicted.append(seat_item["seatId"])
                if not conflicted:
                    conflicted = [s["seatId"] for s in seat_items]
                raise ApiError(
                    409,
                    f"Seat(s) {', '.join(conflicted)} are already held or booked. Please select different seats.",
                    conflicted_seats=conflicted,
                )
            raise

    def mark_seats_released(self, showtime_key: str, seat_ids: list[str] | None = None) -> int:
        existing = self.list_seats_for_show(showtime_key)
        released = 0
        for s in existing:
            if s.get("status") == "HELD" and (not seat_ids or s["seatId"] in seat_ids):
                self.seats.update_item(
                    Key={"showtimeKey": showtime_key, "seatId": s["seatId"]},
                    UpdateExpression="SET #st = :rel REMOVE ttlEpoch",
                    ExpressionAttributeNames={"#st": "status"},
                    ExpressionAttributeValues={":rel": "RELEASED"},
                )
                released += 1
        return released

    def release_seats_for_draft(self, showtime_key: str, draft_id: str) -> int:
        existing = self.list_seats_for_show(showtime_key)
        released = 0
        for s in existing:
            if s.get("bookingDraftId") == draft_id and s.get("status") != "BOOKED":
                self.seats.update_item(
                    Key={"showtimeKey": showtime_key, "seatId": s["seatId"]},
                    UpdateExpression="SET #st = :rel REMOVE ttlEpoch",
                    ExpressionAttributeNames={"#st": "status"},
                    ExpressionAttributeValues={":rel": "RELEASED"},
                )
                released += 1
        return released

    def release_any_seats_for_draft(self, showtime_key: str, draft_id: str) -> int:
        """Releases HELD or BOOKED seats when cancelling a booking."""
        existing = self.list_seats_for_show(showtime_key)
        released = 0
        for s in existing:
            if s.get("bookingDraftId") == draft_id:
                self.seats.update_item(
                    Key={"showtimeKey": showtime_key, "seatId": s["seatId"]},
                    UpdateExpression="SET #st = :rel REMOVE ttlEpoch",
                    ExpressionAttributeNames={"#st": "status"},
                    ExpressionAttributeValues={":rel": "RELEASED"},
                )
                released += 1
        return released

    def confirm_booking_transaction(
        self,
        *,
        booking: dict,
        seat_ids: list[str],
    ) -> None:
        bookings_table = self.db.table_name("Bookings")
        seats_table = self.db.table_name("Seats")

        transact_items = [
            {
                "Update": {
                    "TableName": bookings_table,
                    "Key": {"bookingDraftId": {"S": booking["bookingDraftId"]}},
                    "UpdateExpression": (
                        "SET #st = :confirmed, confirmationCode = :code, "
                        "confirmedAt = :cat REMOVE holdTtlEpoch, failureReason"
                    ),
                    "ConditionExpression": "#st = :pending",
                    "ExpressionAttributeNames": {"#st": "status"},
                    "ExpressionAttributeValues": {
                        ":confirmed": {"S": "CONFIRMED"},
                        ":pending": {"S": booking["previousStatus"]},
                        ":code": {"S": booking["confirmationCode"]},
                        ":cat": {"S": booking["confirmedAt"]},
                    },
                }
            }
        ]
        for seat_id in seat_ids:
            transact_items.append(
                {
                    "Update": {
                        "TableName": seats_table,
                        "Key": {
                            "showtimeKey": {"S": booking["showtimeKey"]},
                            "seatId": {"S": seat_id},
                        },
                        "UpdateExpression": "SET #st = :booked REMOVE ttlEpoch",
                        "ExpressionAttributeNames": {"#st": "status"},
                        "ExpressionAttributeValues": {":booked": {"S": "BOOKED"}},
                    }
                }
            )
        self.client.transact_write_items(TransactItems=transact_items)

    # SnackOrders
    def save_snack_order(self, order: dict) -> dict:
        doc = clean_for_dynamo(dict(order))
        self.snack_orders.put_item(Item=doc)
        return from_dynamo(doc)

    def find_snack_order(self, draft_id: str) -> dict | None:
        resp = self.snack_orders.get_item(Key={"bookingDraftId": draft_id})
        item = resp.get("Item")
        return from_dynamo(item) if item else None

    @staticmethod
    def _to_av(val) -> dict:
        from boto3.dynamodb.types import TypeSerializer

        return TypeSerializer().serialize(val)
