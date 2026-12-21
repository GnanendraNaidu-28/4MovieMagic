from datetime import date
import json
import logging
from pathlib import Path
import uuid
from app.security.password import hash_password

log = logging.getLogger("moviemagic.seeder")

DEFAULT_THEATRES = [
    ("tht-hyd-01", "PVR Icon: Banjara Hills", "Hyderabad", "Road No. 12, Banjara Hills", "Audi 01 • Laser IMAX", "10:30 AM,01:45 PM,05:15 PM,08:45 PM"),
    ("tht-hyd-02", "AMB Cinemas: Gachibowli", "Hyderabad", "Kondapur Main Road", "Screen 03 • Dolby Atmos", "11:15 AM,02:30 PM,06:00 PM,09:30 PM"),
    ("tht-hyd-03", "INOX: Prism Mall", "Hyderabad", "Financial District", "Audi 02 • 4K Projection", "12:00 PM,03:20 PM,06:50 PM,10:15 PM"),
    ("tht-blr-01", "PVR: Orion Mall", "Bengaluru", "Rajajinagar", "Audi 01 • IMAX", "10:15 AM,01:30 PM,05:00 PM,08:30 PM"),
    ("tht-blr-02", "INOX: Garuda Mall", "Bengaluru", "Magrath Road", "Screen 04 • Dolby Atmos", "11:45 AM,03:00 PM,06:30 PM,09:45 PM"),
    ("tht-mum-01", "PVR Icon: Phoenix Palladium", "Mumbai", "Lower Parel", "Audi 02 • Laser 4K", "10:45 AM,02:00 PM,05:30 PM,09:00 PM"),
    ("tht-mum-02", "INOX: Megaplex Inorbit", "Mumbai", "Malad West", "Screen 01 • IMAX", "11:30 AM,02:45 PM,06:15 PM,09:30 PM"),
    ("tht-del-01", "PVR Director’s Cut: Ambience", "Delhi NCR", "Vasant Kunj", "Audi 01 • Luxe", "11:00 AM,02:15 PM,05:45 PM,09:15 PM"),
    ("tht-del-02", "INOX: Nehru Place", "Delhi NCR", "South Delhi", "Screen 02 • Dolby Atmos", "10:30 AM,01:50 PM,05:10 PM,08:40 PM"),
    ("tht-chn-01", "SPI Palazzo: Nexus Vijaya", "Chennai", "Vadapalani", "Audi 01 • IMAX", "10:20 AM,01:40 PM,05:05 PM,08:35 PM"),
    ("tht-chn-02", "PVR: VR Chennai", "Chennai", "Anna Nagar", "Screen 03 • Dolby Atmos", "11:30 AM,02:55 PM,06:20 PM,09:40 PM"),
]

DEFAULT_SNACKS = [
    ("snk-pop-01", "popcorn", "Classic Salted Popcorn", "Light, airy kernels popped in golden oil with classic sea salt seasoning.", 180, "images/snacks/classic-popcorn.jpg", True, True, "Bestseller", "Regular 180g", 1),
    ("snk-pop-02", "popcorn", "Butter Popcorn", "Warm theatre-style popcorn tossed in rich melted creamery butter.", 210, "images/snacks/classic-popcorn.jpg", True, True, "Classic Hit", "Medium 220g", 2),
    ("snk-pop-03", "popcorn", "Cheese Popcorn", "Crunchy golden popcorn coated in sharp aged cheddar seasoning.", 230, "images/snacks/cheese-caramel-popcorn.jpg", True, False, "Fan Favourite", "Medium 220g", 3),
    ("snk-pop-04", "popcorn", "Caramel Popcorn", "Hand-kettle glazed popcorn coated in rich amber butter caramel.", 240, "images/snacks/cheese-caramel-popcorn.jpg", True, False, "Sweet Crunch", "Medium 230g", 4),
    ("snk-pop-05", "popcorn", "Large Family Popcorn", "Jumbo sharing tub of freshly popped salted or buttered theatre popcorn.", 360, "images/snacks/classic-popcorn.jpg", True, True, "Sharing Tub", "Jumbo 400g", 5),
    ("snk-bev-01", "beverages", "Coca-Cola", "Ice-cold classic Coca-Cola poured fresh with crushed ice.", 100, "images/snacks/cola-drinks.jpg", True, True, "Chilled", "500 ml Cup", 6),
    ("snk-bev-02", "beverages", "Pepsi", "Crisp refreshing Pepsi cola served chilled from the cinema fountain.", 100, "images/snacks/cola-drinks.jpg", True, False, "Chilled", "500 ml Cup", 7),
    ("snk-bev-03", "beverages", "Sprite", "Sparkling lemon-lime refreshment with crisp citrus zing.", 100, "images/snacks/lime-water-drinks.jpg", True, False, "Zero Caffeine", "500 ml Cup", 8),
    ("snk-bev-04", "beverages", "Cold Coffee", "Velvety café-style iced coffee blended with chilled milk and cocoa.", 160, "images/snacks/cola-drinks.jpg", True, True, "Barista Pick", "350 ml Bottle", 9),
    ("snk-bev-05", "beverages", "Fresh Lime Soda", "Zesty fresh lime juice topped with chilled sparkling soda and rock salt.", 120, "images/snacks/lime-water-drinks.jpg", True, False, "Refreshing", "400 ml Glass", 10),
    ("snk-bev-06", "beverages", "Bottled Mineral Water", "Purified chilled mineral water sealed for theatre convenience.", 60, "images/snacks/lime-water-drinks.jpg", True, False, "Essential", "750 ml Bottle", 11),
    ("snk-snk-01", "snacks", "Crispy French Fries", "Golden salted shoestring potato fries served hot with tomato ketchup.", 140, "images/snacks/fries-nachos.jpg", True, False, "Crispy Hot", "Regular 150g", 12),
    ("snk-snk-02", "snacks", "Loaded Nachos with Cheese", "Warm tortilla chips layered with melted cheddar queso and jalapeños.", 190, "images/snacks/fries-nachos.jpg", True, True, "Crowd Puller", "200g Tray", 13),
    ("snk-snk-03", "snacks", "Veg Burger", "Crispy herb-spiced veggie patty with lettuce and tangy mayo in a toasted bun.", 170, "images/snacks/burgers-sandwich.jpg", True, False, "Freshly Grilled", "180g Serve", 14),
    ("snk-snk-04", "snacks", "Chicken Burger", "Juicy seasoned chicken fillet with melted cheese and signature sauce.", 210, "images/snacks/burgers-sandwich.jpg", False, False, "Chef Special", "200g Serve", 15),
    ("snk-snk-05", "snacks", "Paneer Grilled Sandwich", "Smoky tandoori-spiced paneer & bell peppers grilled in multigrain bread.", 180, "images/snacks/burgers-sandwich.jpg", True, False, "High Protein", "2 Slices", 16),
    ("snk-piz-01", "pizza", "Margherita Pizza", "Hand-tossed 8-inch personal pizza with San Marzano sauce and mozzarella.", 250, "images/snacks/pizza.jpg", True, True, "Stone-Baked", "8-inch Personal", 17),
    ("snk-piz-02", "pizza", "Farmhouse Veg Pizza", "Crispy capsicum, sweet corn, onions, olives, and extra mozzarella.", 290, "images/snacks/pizza.jpg", True, False, "Loaded Veggies", "8-inch Personal", 18),
    ("snk-piz-03", "pizza", "Chicken Pepperoni Pizza", "Smoky chicken pepperoni slices over bubbling mozzarella and oregano crust.", 340, "images/snacks/pizza.jpg", False, False, "Hot & Savory", "8-inch Personal", 19),
    ("snk-cmb-01", "combos", "Solo Movie Combo", "Regular Classic Salted Popcorn paired with 1 chilled 500 ml soft drink.", 250, "images/snacks/cinema-combo.jpg", True, True, "Save ₹30", "1 Popcorn + 1 Drink", 20),
    ("snk-cmb-02", "combos", "Couple Combo", "2 Medium Butter/Cheese Popcorns paired with 2 chilled 500 ml drinks.", 460, "images/snacks/cinema-combo.jpg", True, True, "Most Ordered", "2 Popcorns + 2 Drinks", 21),
    ("snk-cmb-03", "combos", "Family Feast Combo", "Large Family Popcorn, Loaded Nachos & 4 chilled 500 ml beverages.", 790, "images/snacks/cinema-combo.jpg", True, False, "Best Value", "Jumbo Tub + Nachos + 4 Drinks", 22),
    ("snk-cmb-04", "combos", "Nachos & Cola Combo", "Loaded Cheese Nachos paired with 1 chilled 500 ml Coca-Cola or Pepsi.", 260, "images/snacks/fries-nachos.jpg", True, False, "Quick Bite", "Nachos + 1 Drink", 23),
]


def seed_all_data(repos: dict, config: dict) -> None:
    # 1. Default Settings
    settings_repo = repos["settings"]
    current_settings = settings_repo.get()
    if "convenienceFeePerTicket" not in current_settings:
        settings_repo.save(
            {
                "settingId": "platform",
                "convenienceFeePerTicket": config["BOOKING_CONVENIENCE_FEE_PER_TICKET"],
                "taxPercent": config["BOOKING_TAX_PERCENT"],
                "holdTtlSeconds": config["BOOKING_HOLD_TTL_SECONDS"],
                "cancellationCutoffHours": config["BOOKING_CANCELLATION_CUTOFF_HOURS"],
            }
        )
    else:
        # Ensure platform row exists in DynamoDB
        if not repos["db"].table("AdminSettings").get_item(Key={"settingId": "platform"}).get("Item"):
            settings_repo.save(
                {
                    "settingId": "platform",
                    "convenienceFeePerTicket": config["BOOKING_CONVENIENCE_FEE_PER_TICKET"],
                    "taxPercent": config["BOOKING_TAX_PERCENT"],
                    "holdTtlSeconds": config["BOOKING_HOLD_TTL_SECONDS"],
                    "cancellationCutoffHours": config["BOOKING_CANCELLATION_CUTOFF_HOURS"],
                }
            )

    # 2. Seed 26 Movies idempotently
    seed_path = Path(__file__).resolve().parent.parent / "seed" / "movies-2026-12.json"
    movie_repo = repos["movies"]
    if seed_path.exists():
        raw_movies = json.loads(seed_path.read_text(encoding="utf-8"))
        existing_ids = {m["id"] for m in movie_repo.list_all()}
        added = 0
        for m in raw_movies:
            if m["id"] not in existing_ids:
                movie_repo.save(m)
                added += 1
        log.info("Movie catalog sync complete: added=%d total=%d", added, len(existing_ids) + added)

    # 3. Seed 11 Theatres & 11 Screens idempotently
    theatre_repo = repos["theatres"]
    existing_theatres = {t["id"] for t in theatre_repo.list_theatres()}
    for tid, name, city, area, screen_name, showtimes_csv in DEFAULT_THEATRES:
        if tid not in existing_theatres:
            theatre_repo.save_theatre(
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
            theatre_repo.save_screen(
                {
                    "screenId": f"scr-{tid}",
                    "theatreId": tid,
                    "name": screen_name,
                    "totalSeats": 124,
                    "pricingTiers": {"Regular": 180, "Premium": 260, "Recliner": 420},
                }
            )

    # 4. Seed 176 Showtimes idempotently (4 movies * 11 theatres * 4 slots)
    today_iso = date.today().isoformat()
    existing_showtimes = {s["showtimeKey"] for s in theatre_repo.list_showtimes()}
    if len(existing_showtimes) < 176:
        sample_movies = ["mov-101", "mov-102", "mov-106", "mov-110"]
        all_theatres = theatre_repo.list_theatres()
        seq = len(existing_showtimes) + 1
        for movie_id in sample_movies:
            for t in all_theatres:
                for slot in t["showtimesCsv"].split(","):
                    trimmed = slot.strip()
                    key = f"{movie_id}__{t['id']}__{today_iso}__{trimmed.replace(' ', '')}"
                    if key not in existing_showtimes:
                        theatre_repo.save_showtime(
                            {
                                "id": seq,
                                "showtimeKey": key,
                                "movieId": movie_id,
                                "theatreId": t["id"],
                                "screenId": f"scr-{t['id']}",
                                "showDate": today_iso,
                                "showTime": trimmed,
                                "regularPrice": 180,
                                "premiumPrice": 260,
                                "reclinerPrice": 420,
                            }
                        )
                        existing_showtimes.add(key)
                        seq += 1

    # 5. Seed 23 Snacks idempotently
    snack_repo = repos["snacks"]
    existing_snacks = {s["id"] for s in snack_repo.list_snacks()}
    for (
        sid,
        cat_id,
        name,
        desc,
        price,
        img,
        veg,
        popular,
        tag,
        serving,
        order_idx,
    ) in DEFAULT_SNACKS:
        if sid not in existing_snacks:
            snack_repo.save(
                {
                    "id": sid,
                    "snackId": sid,
                    "categoryId": cat_id,
                    "name": name,
                    "description": desc,
                    "price": price,
                    "imageUrl": img,
                    "fallbackImageUrl": "images/snacks/fallback-snack.svg",
                    "veg": veg,
                    "popular": popular,
                    "available": True,
                    "tag": tag,
                    "servingInfo": serving,
                    "displayOrder": str(order_idx),
                }
            )

    # 6. Seed Initial Admin Account (username='admin', BCrypt hash of '25AFAIM000', mustChangePassword=True)
    user_repo = repos["users"]
    admin_username = (config.get("ADMIN_BOOTSTRAP_USERNAME") or "admin").strip().lower()
    admin_email = (config.get("ADMIN_BOOTSTRAP_EMAIL") or "admin@moviemagic.local").strip().lower()
    admin_pwd = config.get("ADMIN_BOOTSTRAP_PASSWORD") or ""
    if admin_pwd and not user_repo.find_by_username(admin_username) and not user_repo.find_by_email(admin_email):
        from datetime import datetime, timezone

        uid = f"USR-ADMIN-{uuid.uuid4().hex[:6].upper()}"
        user_repo.save(
            {
                "id": uid,
                "userId": uid,
                "username": admin_username,
                "fullName": "MOVIE MAGIC Administrator",
                "email": admin_email,
                "passwordHash": hash_password(admin_pwd),
                "role": "ROLE_ADMIN",
                "mustChangePassword": bool(config.get("ADMIN_REQUIRE_PASSWORD_CHANGE", True)),
                "createdAt": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
            }
        )
        log.info("Initialized BCrypt-hashed admin username=%s", admin_username)
