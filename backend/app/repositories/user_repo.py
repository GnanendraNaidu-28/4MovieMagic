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


class UserRepository:
    def __init__(self, db):
        self.users = db.table("Users")
        self.watchlists = db.table("Watchlists")

    def save(self, user: dict) -> dict:
        payload = clean_for_dynamo(dict(user))
        self.users.put_item(Item=payload)
        return from_dynamo(payload)

    def find_by_id(self, user_id: str) -> dict | None:
        resp = self.users.get_item(Key={"userId": str(user_id)})
        item = resp.get("Item")
        return from_dynamo(item) if item else None

    def find_by_email(self, email: str) -> dict | None:
        if not email:
            return None
        resp = self.users.query(
            IndexName="EmailIndex",
            KeyConditionExpression=Key("email").eq(email.strip().lower()),
            Limit=1,
        )
        items = resp.get("Items", [])
        return from_dynamo(items[0]) if items else None

    def find_by_username(self, username: str) -> dict | None:
        if not username:
            return None
        resp = self.users.query(
            IndexName="UsernameIndex",
            KeyConditionExpression=Key("username").eq(username.strip().lower()),
            Limit=1,
        )
        items = resp.get("Items", [])
        return from_dynamo(items[0]) if items else None

    def find_by_identifier(self, identifier: str) -> dict | None:
        ident = (identifier or "").strip().lower()
        return self.find_by_email(ident) or self.find_by_username(ident)

    def list_all(self) -> list[dict]:
        return _scan_all(self.users)

    # Watchlist operations (PK: userId, SK: movieId)
    def list_watchlist_movie_ids(self, user_id: str) -> list[str]:
        resp = self.watchlists.query(
            KeyConditionExpression=Key("userId").eq(str(user_id))
        )
        return [item["movieId"] for item in resp.get("Items", [])]

    def toggle_watchlist(self, user_id: str, movie_id: str) -> bool:
        uid = str(user_id)
        mid = str(movie_id)
        existing = self.watchlists.get_item(Key={"userId": uid, "movieId": mid}).get(
            "Item"
        )
        if existing:
            self.watchlists.delete_item(Key={"userId": uid, "movieId": mid})
            return False
        self.watchlists.put_item(Item={"userId": uid, "movieId": mid})
        return True
