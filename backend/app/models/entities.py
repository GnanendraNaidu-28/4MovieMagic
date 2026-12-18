from dataclasses import dataclass

SEAT_PRICING = {
    "Regular": 180,
    "Premium": 260,
    "Recliner": 420,
}

SNACK_CATEGORIES = [
    {
        "id": "popcorn",
        "name": "Popcorn",
        "description": "Freshly popped theatre classics & gourmet tubs",
        "displayOrder": 1,
    },
    {
        "id": "beverages",
        "name": "Beverages",
        "description": "Chilled fountain drinks, sodas & bottled water",
        "displayOrder": 2,
    },
    {
        "id": "snacks",
        "name": "Snacks",
        "description": "Crispy fries, loaded nachos, sandwiches & burgers",
        "displayOrder": 3,
    },
    {
        "id": "pizza",
        "name": "Pizza",
        "description": "Hot stone-baked pizzas fresh from the oven",
        "displayOrder": 4,
    },
    {
        "id": "combos",
        "name": "Combos",
        "description": "Curated cinema meal bundles with instant savings",
        "displayOrder": 5,
    },
]


@dataclass(frozen=True)
class SeatSpec:
    seat_id: str
    category: str
    price: int


def build_seat_catalog() -> dict[str, SeatSpec]:
    catalog: dict[str, SeatSpec] = {}
    for row in ("A", "B", "C", "D"):
        for num in range(1, 13):
            sid = f"{row}{num}"
            catalog[sid] = SeatSpec(sid, "Regular", 180)
    for row in ("E", "F", "G", "H"):
        for num in range(1, 15):
            sid = f"{row}{num}"
            catalog[sid] = SeatSpec(sid, "Premium", 260)
    for row in ("I", "J"):
        for num in range(1, 11):
            sid = f"{row}{num}"
            catalog[sid] = SeatSpec(sid, "Recliner", 420)
    return catalog


SEAT_CATALOG: dict[str, SeatSpec] = build_seat_catalog()
