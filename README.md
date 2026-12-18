# MOVIE MAGIC — Python Flask, Boto3 & AWS DynamoDB Movie Ticket Booking Platform

A complete full-stack movie ticket booking storefront and 14-module admin console featuring the **Black & Yellow** cinema design system (`#080808`, `#141414`, `#1C1C1C`, `#FFD600`, `#FFC400`) and a new cinematic **MOVIE MAGIC** logo.

## Architecture Overview

| Component | Technology |
| :--- | :--- |
| **Frontend** | HTML5, CSS3, JavaScript (Vanilla ES6+), **Bootstrap 5.3** |
| **Backend API** | **Python 3 + Flask 3** (Application Factory, Blueprints, Waitress / Gunicorn) |
| **Primary Database** | **Amazon DynamoDB** via **Boto3** (13 tables, GSIs, TTL, conditional transactions) |
| **Local Database** | **Amazon DynamoDB Local** (`http://localhost:8000`) |
| **Notifications** | **Amazon SNS** via Boto3 (with local mock logging & DynamoDB notification archive) |
| **Media Storage** | **Amazon S3** via Boto3 (or local `/uploads` directory in local development mode) |
| **Monitoring** | Structured Python logs + **Amazon CloudWatch** Logs & Metrics via Boto3 |
| **Security** | BCrypt password hashing, PyJWT (`HS256`), login rate limiting, mandatory first-login admin password change, EC2 IAM Instance Role |
| **Booking Flow** | Browse Movies → City/Theatre/Showtime → Interactive Seat Map → Snacks & Beverages → **Booking Summary & Instant Confirmation** (no payment gateway) |

## Preserved Catalog & Features
- **26 Default Movies** (`21` Now Showing, `5` Upcoming)
- **11 Theatres across 5 Cities** (`Hyderabad`, `Bengaluru`, `Mumbai`, `Delhi NCR`, `Chennai`) & **11 Screens**
- **176 Showtime Slots**
- **23 Snacks & Beverages** across **5 Categories** (`Popcorn`, `Beverages`, `Snacks`, `Pizza`, `Combos`)
- **Seat Tiers**: Regular A–D (`₹180`), Premium E–H (`₹260`), Balcony / Recliner I–J (`₹420`)
- **Separate Admin Console** (`/admin.html`): Initial login `admin` / `25AFAIM000` (mandatory password change on first login)

## Local Windows PowerShell Startup

From `C:\Users\daggu\OneDrive\Desktop\MovieMagic-Flask`:

```powershell
# Start DynamoDB Local (8000), Python Flask Backend (8080), and Frontend (5500)
powershell -ExecutionPolicy Bypass -File .\start-local.ps1

# Check health
Invoke-RestMethod http://localhost:8080/api/v1/health

# Stop all local servers
powershell -ExecutionPolicy Bypass -File .\stop-local.ps1
```

## Automated Testing (`pytest` + Playwright)

```powershell
.\backend\.venv\Scripts\python.exe -m pytest backend\tests -v
```
