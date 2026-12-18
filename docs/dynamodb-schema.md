# MOVIE MAGIC — Amazon DynamoDB Schema (13 Tables)

All 13 tables use **PAY_PER_REQUEST** capacity mode and Boto3 `Query`, `GetItem`, `PutItem`, `UpdateItem`, `DeleteItem`, and `TransactWriteItems` operations.

| # | Logical Table | DynamoDB Table Name | Partition Key (PK) | Sort Key (SK) | Global Secondary Indexes (GSIs) | TTL |
|---:|---|---|---|---:|---|---|
| 1 | Users | `MovieMagic_Users` | `userId` (S) | — | `EmailIndex` (`email`), `UsernameIndex` (`username`) | — |
| 2 | Movies | `MovieMagic_Movies` | `movieId` (S) | — | `StatusReleaseDateIndex` (`status`, `releaseDate`) | — |
| 3 | Theatres | `MovieMagic_Theatres` | `theatreId` (S) | — | `CityIndex` (`city`, `theatreId`) | — |
| 4 | Screens | `MovieMagic_Screens` | `screenId` (S) | — | `TheatreIndex` (`theatreId`, `screenId`) | — |
| 5 | Showtimes | `MovieMagic_Showtimes` | `showtimeKey` (S) | — | `MovieDateIndex` (`movieId`, `showDate`), `TheatreIndex` (`theatreId`, `showtimeKey`) | — |
| 6 | Seats | `MovieMagic_Seats` | `showtimeKey` (S) | `seatId` (S) | — | `ttlEpoch` |
| 7 | Bookings | `MovieMagic_Bookings` | `bookingDraftId` (S) | — | `UserBookingsIndex` (`userId`, `createdAt`), `IdempotencyIndex` (`idempotencyKey`) | `holdTtlEpoch` |
| 8 | Snacks | `MovieMagic_Snacks` | `snackId` (S) | — | `CategoryOrderIndex` (`categoryId`, `displayOrder` N) | — |
| 9 | Snack Orders | `MovieMagic_SnackOrders` | `bookingDraftId` (S) | — | — | — |
| 10 | Watchlists | `MovieMagic_Watchlists` | `userId` (S) | `movieId` (S) | — | — |
| 11 | Notifications | `MovieMagic_Notifications` | `notificationId` (S) | — | `TopicCreatedAtIndex` (`topic`, `createdAt`) | — |
| 12 | Admin Settings | `MovieMagic_AdminSettings` | `settingId` (S) | — | — | — |
| 13 | Audit Logs | `MovieMagic_AuditLogs` | `logId` (S) | — | `PartitionCreatedAtIndex` (`logPartition`, `createdAt`) | — |

## Concurrent Seat Hold & Atomic Confirmation

`BookingRepository.atomic_hold_seats(...)` uses `client.transact_write_items` writing the booking draft (`attribute_not_exists(bookingDraftId)`) and every seat item with:
```text
ConditionExpression: attribute_not_exists(seatId) OR #st = :released OR ttlEpoch < :now
```
Direct booking confirmation (`POST /api/v1/bookings/{draftId}/confirm`) executes an atomic `transact_write_items` updating `MovieMagic_Bookings` (`CONFIRMED`, assigning `confirmationCode` and removing `holdTtlEpoch`) and all `MovieMagic_Seats` (`BOOKED`, removing `ttlEpoch`).
