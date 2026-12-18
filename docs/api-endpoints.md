# MOVIE MAGIC — Flask REST API Reference (`/api/v1`)

## Authentication & Customer Profile
- `POST /api/v1/auth/register` — Register customer account (`ROLE_USER`, BCrypt hashed)
- `POST /api/v1/auth/login` — Authenticate by `username` or `email` + `password` (rate-limited; returns JWT + `mustChangePassword` flag)
- `POST /api/v1/auth/change-password` — Update password (required for initial `admin` login before admin endpoints unlock)
- `POST /api/v1/auth/forgot-password` — Generate short-lived reset token & trigger SNS event
- `POST /api/v1/auth/reset-password` — Complete password reset
- `GET /api/v1/users/me` / `PUT /api/v1/users/me` — Fetch/update customer profile

## Movies, Theatres, Screens & Showtimes
- `GET /api/v1/movies` — List/filter movies (`search`, `status`, `language`, `genre`)
- `GET /api/v1/movies/{id}` — Movie details
- `GET /api/v1/theatres` — List theatres (`city`)
- `GET /api/v1/screens` — List screens (`theatreId`)
- `GET /api/v1/showtimes` — List showtime slots (`movieId`, `theatreId`)
- `GET /api/v1/shows/{showtimeKey}/seats` — Real-time seat availability (`bookedSeatIds`, `lockedSeatIds`, pricing)

## Bookings, Summary, Confirmation, Watchlist & Snacks
- `POST /api/v1/bookings/holds` (alias `POST /api/v1/bookings`) — Atomically lock up to 8 seats in DynamoDB with 5-minute TTL & `Idempotency-Key`
- `GET /api/v1/bookings/{id}` — Retrieve booking summary draft, per-seat breakdown, snacks & total
- `POST /api/v1/bookings/{id}/confirm` — Confirm booking directly without payment gateway (atomic DynamoDB `BOOKED` seat update & SNS confirmation notification)
- `DELETE /api/v1/bookings/{id}` — Cancel pending hold & release seats
- `POST /api/v1/bookings/{id}/cancel` — Cancel booking per policy & notify SNS
- `GET /api/v1/users/me/bookings` — Authenticated customer booking history
- `GET /api/v1/users/me/watchlist` / `POST /api/v1/users/me/watchlist/{movieId}` — Customer watchlist
- `GET /api/v1/snacks` / `GET /api/v1/snacks/categories` — 23 snacks across 5 categories
- `GET/POST/DELETE /api/v1/bookings/{id}/snacks` — Manage snacks attached to booking draft

## Admin (`ROLE_ADMIN` + password changed)
- `GET /api/v1/admin/dashboard` — Live KPI counts & revenue
- `GET /api/v1/admin/bookings` & `PATCH /api/v1/admin/bookings/{id}/status`
- `GET /api/v1/admin/customers`
- `GET /api/v1/admin/analytics`
- `GET /api/v1/admin/notifications` & `POST /api/v1/admin/notifications/test`
- `GET /api/v1/admin/audit-logs`
- `GET/PUT /api/v1/admin/settings`
- `POST/PUT/PATCH/DELETE /api/v1/admin/movies/**` & `POST /api/v1/admin/movies/import-merge`
- `POST/PUT/DELETE /api/v1/admin/theatres/**`
- `POST/DELETE /api/v1/admin/showtimes/**`
- `POST/PUT/DELETE /api/v1/admin/snacks/**`
- `POST /api/v1/admin/seats/release`
- `POST /api/v1/admin/media/upload`

## Health
- `GET /api/v1/health` — Service, DynamoDB status, catalog counts, AWS integration status, and CloudWatch monitoring metrics
