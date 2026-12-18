from boto3.dynamodb.conditions import Key
from app.utils.serializers import clean_for_dynamo, from_dynamo


def _scan_all(table) -> list[dict]:
    items = []
    resp = table.scan()
    items.extend(resp.get("Items", []))
    while "LastEvaluatedKey" in resp:
        resp = table.scan(ExclusiveStartKey=resp["LastEvaluatedKey"])
        items.extend(resp.get("Items", []))
    return [from_dynamo(x) for x in items]


class NotificationRepository:
    def __init__(self, db):
        self.table = db.table("Notifications")

    def save(self, item: dict) -> dict:
        doc = clean_for_dynamo(dict(item))
        self.table.put_item(Item=doc)
        return from_dynamo(doc)

    def list_recent(self, limit: int = 100) -> list[dict]:
        items = _scan_all(self.table)
        items.sort(key=lambda n: n.get("createdAt", ""), reverse=True)
        return items[:limit]


class SettingsRepository:
    def __init__(self, db):
        self.table = db.table("AdminSettings")

    def get(self) -> dict:
        resp = self.table.get_item(Key={"settingId": "platform"})
        item = resp.get("Item")
        if item:
            return from_dynamo(item)
        return {
            "settingId": "platform",
            "convenienceFeePerTicket": 0,
            "taxPercent": 0,
            "holdTtlSeconds": 300,
            "cancellationCutoffHours": 2,
        }

    def save(self, settings: dict) -> dict:
        doc = clean_for_dynamo(dict(settings))
        doc["settingId"] = "platform"
        self.table.put_item(Item=doc)
        return from_dynamo(doc)


class AuditLogRepository:
    def __init__(self, db):
        self.table = db.table("AuditLogs")

    def save(self, entry: dict) -> dict:
        doc = clean_for_dynamo(dict(entry))
        doc["logPartition"] = "AUDIT"
        self.table.put_item(Item=doc)
        return from_dynamo(doc)

    def list_recent(self, limit: int = 100) -> list[dict]:
        resp = self.table.query(
            IndexName="PartitionCreatedAtIndex",
            KeyConditionExpression=Key("logPartition").eq("AUDIT"),
            ScanIndexForward=False,
            Limit=limit,
        )
        return [from_dynamo(x) for x in resp.get("Items", [])]
