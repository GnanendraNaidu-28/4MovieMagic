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


class MovieRepository:
    def __init__(self, db):
        self.table = db.table("Movies")

    def save(self, movie: dict) -> dict:
        doc = clean_for_dynamo(dict(movie))
        doc["movieId"] = doc["id"]
        self.table.put_item(Item=doc)
        return from_dynamo(doc)

    def find_by_id(self, movie_id: str) -> dict | None:
        resp = self.table.get_item(Key={"movieId": movie_id})
        item = resp.get("Item")
        return from_dynamo(item) if item else None

    def delete(self, movie_id: str) -> None:
        self.table.delete_item(Key={"movieId": movie_id})

    def list_by_status(self, status: str) -> list[dict]:
        resp = self.table.query(
            IndexName="StatusReleaseDateIndex",
            KeyConditionExpression=Key("status").eq(status),
        )
        return [from_dynamo(x) for x in resp.get("Items", [])]

    def list_all(self) -> list[dict]:
        return _scan_all(self.table)


class TheatreRepository:
    def __init__(self, db):
        self.theatres = db.table("Theatres")
        self.screens = db.table("Screens")
        self.showtimes = db.table("Showtimes")

    # Theatres
    def save_theatre(self, theatre: dict) -> dict:
        doc = clean_for_dynamo(dict(theatre))
        doc["theatreId"] = doc["id"]
        self.theatres.put_item(Item=doc)
        return from_dynamo(doc)

    def find_theatre(self, theatre_id: str) -> dict | None:
        resp = self.theatres.get_item(Key={"theatreId": theatre_id})
        item = resp.get("Item")
        return from_dynamo(item) if item else None

    def delete_theatre(self, theatre_id: str) -> None:
        self.theatres.delete_item(Key={"theatreId": theatre_id})

    def list_theatres(self, city: str | None = None) -> list[dict]:
        if city and city.strip():
            # CityIndex has exact case match; match known city casing or scan fallback if casing differs
            resp = self.theatres.query(
                IndexName="CityIndex",
                KeyConditionExpression=Key("city").eq(city.strip()),
            )
            items = [from_dynamo(x) for x in resp.get("Items", [])]
            if items:
                return items
            c_low = city.strip().lower()
            return [t for t in _scan_all(self.theatres) if t.get("city", "").lower() == c_low]
        return _scan_all(self.theatres)

    # Screens
    def save_screen(self, screen: dict) -> dict:
        doc = clean_for_dynamo(dict(screen))
        self.screens.put_item(Item=doc)
        return from_dynamo(doc)

    def list_screens_by_theatre(self, theatre_id: str) -> list[dict]:
        resp = self.screens.query(
            IndexName="TheatreIndex",
            KeyConditionExpression=Key("theatreId").eq(theatre_id),
        )
        return [from_dynamo(x) for x in resp.get("Items", [])]

    def list_all_screens(self) -> list[dict]:
        return _scan_all(self.screens)

    # Showtimes
    def save_showtime(self, showtime: dict) -> dict:
        doc = clean_for_dynamo(dict(showtime))
        self.showtimes.put_item(Item=doc)
        return from_dynamo(doc)

    def find_showtime(self, showtime_key: str) -> dict | None:
        resp = self.showtimes.get_item(Key={"showtimeKey": showtime_key})
        item = resp.get("Item")
        return from_dynamo(item) if item else None

    def delete_showtime(self, showtime_key_or_id: str) -> bool:
        target = str(showtime_key_or_id)
        if "__" in target:
            if not self.find_showtime(target):
                return False
            self.showtimes.delete_item(Key={"showtimeKey": target})
            return True
        # Numeric ID compatibility
        for st in self.list_showtimes():
            if str(st.get("id")) == target:
                self.showtimes.delete_item(Key={"showtimeKey": st["showtimeKey"]})
                return True
        return False

    def list_showtimes(self, movie_id: str | None = None, theatre_id: str | None = None) -> list[dict]:
        if movie_id and movie_id.strip():
            resp = self.showtimes.query(
                IndexName="MovieDateIndex",
                KeyConditionExpression=Key("movieId").eq(movie_id.strip()),
            )
            return [from_dynamo(x) for x in resp.get("Items", [])]
        if theatre_id and theatre_id.strip():
            resp = self.showtimes.query(
                IndexName="TheatreIndex",
                KeyConditionExpression=Key("theatreId").eq(theatre_id.strip()),
            )
            return [from_dynamo(x) for x in resp.get("Items", [])]
        return _scan_all(self.showtimes)


class SnackRepository:
    def __init__(self, db):
        self.snacks = db.table("Snacks")

    def save(self, snack: dict) -> dict:
        doc = clean_for_dynamo(dict(snack))
        doc["snackId"] = doc["id"]
        self.snacks.put_item(Item=doc)
        return from_dynamo(doc)

    def find_by_id(self, snack_id: str) -> dict | None:
        resp = self.snacks.get_item(Key={"snackId": snack_id})
        item = resp.get("Item")
        return from_dynamo(item) if item else None

    def delete(self, snack_id: str) -> None:
        self.snacks.delete_item(Key={"snackId": snack_id})

    def list_snacks(self, category_id: str | None = None) -> list[dict]:
        if category_id and category_id.strip() and category_id.strip().lower() != "all":
            resp = self.snacks.query(
                IndexName="CategoryOrderIndex",
                KeyConditionExpression=Key("categoryId").eq(category_id.strip().lower()),
                ScanIndexForward=True,
            )
            return [from_dynamo(x) for x in resp.get("Items", [])]
        items = _scan_all(self.snacks)
        items.sort(key=lambda x: int(x.get("displayOrder", 0)))
        return items
