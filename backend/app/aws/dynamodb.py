import logging
import time
import boto3
from botocore.exceptions import ClientError

log = logging.getLogger("moviemagic.dynamodb")


class DynamoDbManager:
    """Manages Boto3 DynamoDB client/resource and all 13 MOVIE MAGIC tables."""

    def __init__(self, config: dict):
        self.region = config["AWS_REGION"]
        self.endpoint = config.get("DYNAMODB_ENDPOINT") or None
        self.prefix = config.get("DYNAMODB_TABLE_PREFIX", "MovieMagic_")
        self.auto_create = bool(config.get("DYNAMODB_AUTO_CREATE", True))

        kwargs: dict = {"region_name": self.region}
        if self.endpoint:
            kwargs["endpoint_url"] = self.endpoint
            # Local DynamoDB uses static local dummy keys when AWS creds are absent
            kwargs["aws_access_key_id"] = config.get("AWS_ACCESS_KEY_ID") or "local"
            kwargs["aws_secret_access_key"] = config.get("AWS_SECRET_ACCESS_KEY") or "local"

        self.resource = boto3.resource("dynamodb", **kwargs)
        self.client = boto3.client("dynamodb", **kwargs)

    def table_name(self, logical_name: str) -> str:
        return f"{self.prefix}{logical_name}"

    def table(self, logical_name: str):
        return self.resource.Table(self.table_name(logical_name))

    def ensure_tables(self) -> list[str]:
        if not self.auto_create:
            return []

        definitions = self._table_definitions()
        existing = set()
        try:
            paginator = self.client.get_paginator("list_tables")
            for page in paginator.paginate():
                existing.update(page.get("TableNames", []))
        except Exception as ex:
            log.warning("Unable to list DynamoDB tables cleanly: %s", ex)

        created = []
        for req in definitions:
            tname = req["TableName"]
            if tname in existing:
                continue
            try:
                self.client.create_table(**req)
                waiter = self.client.get_waiter("table_exists")
                waiter.wait(TableName=tname, WaiterConfig={"Delay": 1, "MaxAttempts": 30})
                created.append(tname)
                log.info("Created DynamoDB table %s", tname)
            except ClientError as ex:
                if ex.response["Error"]["Code"] == "ResourceInUseException":
                    continue
                raise

        self._enable_ttl(self.table_name("Seats"), "ttlEpoch")
        self._enable_ttl(self.table_name("Bookings"), "holdTtlEpoch")
        return created

    def health_check(self) -> tuple[bool, str]:
        try:
            resp = self.client.list_tables(Limit=20)
            names = resp.get("TableNames", [])
            return True, f"{len(names)} table(s) reachable"
        except Exception as ex:
            return False, str(ex)

    def _enable_ttl(self, table_name: str, attr_name: str) -> None:
        try:
            desc = self.client.describe_time_to_live(TableName=table_name)
            status = desc.get("TimeToLiveDescription", {}).get("TimeToLiveStatus")
            if status in {"ENABLED", "ENABLING"}:
                return
            self.client.update_time_to_live(
                TableName=table_name,
                TimeToLiveSpecification={"Enabled": True, "AttributeName": attr_name},
            )
        except Exception:
            # Some local engines ignore TTL API calls; application queries also enforce TTL checks
            pass

    @staticmethod
    def _gsi(index_name: str, pk: str, sk: str | None = None) -> dict:
        key_schema = [{"AttributeName": pk, "KeyType": "HASH"}]
        if sk:
            key_schema.append({"AttributeName": sk, "KeyType": "RANGE"})
        return {
            "IndexName": index_name,
            "KeySchema": key_schema,
            "Projection": {"ProjectionType": "ALL"},
        }

    def _build_table(
        self,
        logical_name: str,
        pk: tuple[str, str],
        sk: tuple[str, str] | None = None,
        gsis: list[tuple[str, tuple[str, str], tuple[str, str] | None]] | None = None,
    ) -> dict:
        attrs = {pk[0]: pk[1]}
        key_schema = [{"AttributeName": pk[0], "KeyType": "HASH"}]
        if sk:
            attrs[sk[0]] = sk[1]
            key_schema.append({"AttributeName": sk[0], "KeyType": "RANGE"})

        gsi_specs = []
        for idx_name, g_pk, g_sk in gsis or []:
            attrs[g_pk[0]] = g_pk[1]
            if g_sk:
                attrs[g_sk[0]] = g_sk[1]
            gsi_specs.append(self._gsi(idx_name, g_pk[0], g_sk[0] if g_sk else None))

        req = {
            "TableName": self.table_name(logical_name),
            "BillingMode": "PAY_PER_REQUEST",
            "AttributeDefinitions": [
                {"AttributeName": k, "AttributeType": t} for k, t in attrs.items()
            ],
            "KeySchema": key_schema,
        }
        if gsi_specs:
            req["GlobalSecondaryIndexes"] = gsi_specs
        return req

    def _table_definitions(self) -> list[dict]:
        return [
            self._build_table(
                "Users",
                ("userId", "S"),
                gsis=[
                    ("EmailIndex", ("email", "S"), None),
                    ("UsernameIndex", ("username", "S"), None),
                ],
            ),
            self._build_table(
                "Movies",
                ("movieId", "S"),
                gsis=[("StatusReleaseDateIndex", ("status", "S"), ("releaseDate", "S"))],
            ),
            self._build_table(
                "Theatres",
                ("theatreId", "S"),
                gsis=[("CityIndex", ("city", "S"), ("theatreId", "S"))],
            ),
            self._build_table(
                "Screens",
                ("screenId", "S"),
                gsis=[("TheatreIndex", ("theatreId", "S"), ("screenId", "S"))],
            ),
            self._build_table(
                "Showtimes",
                ("showtimeKey", "S"),
                gsis=[
                    ("MovieDateIndex", ("movieId", "S"), ("showDate", "S")),
                    ("TheatreIndex", ("theatreId", "S"), ("showtimeKey", "S")),
                ],
            ),
            self._build_table("Seats", ("showtimeKey", "S"), ("seatId", "S")),
            self._build_table(
                "Bookings",
                ("bookingDraftId", "S"),
                gsis=[
                    ("UserBookingsIndex", ("userId", "S"), ("createdAt", "S")),
                    ("IdempotencyIndex", ("idempotencyKey", "S"), None),
                ],
            ),
            self._build_table(
                "Snacks",
                ("snackId", "S"),
                gsis=[("CategoryOrderIndex", ("categoryId", "S"), ("displayOrder", "S"))],
            ),
            self._build_table("SnackOrders", ("bookingDraftId", "S")),
            self._build_table("Watchlists", ("userId", "S"), ("movieId", "S")),
            self._build_table(
                "Notifications",
                ("notificationId", "S"),
                gsis=[("TopicCreatedAtIndex", ("topic", "S"), ("createdAt", "S"))],
            ),
            self._build_table("AdminSettings", ("settingId", "S")),
            self._build_table(
                "AuditLogs",
                ("logId", "S"),
                gsis=[("PartitionCreatedAtIndex", ("logPartition", "S"), ("createdAt", "S"))],
            ),
        ]
