# Nobat API

Appointment booking API built with NestJS, Prisma and PostgreSQL.

Customers pick a provider and a service, see the slots that are actually free, and book one. Providers publish their services and weekly working hours and see their day. Overlapping bookings are rejected by the database, not by a best-effort check in application code.

![NestJS](https://img.shields.io/badge/NestJS-12-e0234e)
![Prisma](https://img.shields.io/badge/Prisma-6-2d3748)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791)
![Node](https://img.shields.io/badge/Node-24-3c873a)
![License](https://img.shields.io/badge/license-MIT-blue)

## Features

- JWT access tokens plus opaque, rotating refresh tokens stored as SHA-256 hashes.
- Role-based access for customers, providers and admins.
- Providers manage services and a weekly schedule (multiple windows per day).
- Slots are calculated on the fly from the schedule, the service duration and existing bookings. There is no slots table to keep in sync.
- Booking creation runs in a `Serializable` transaction and a nullable unique `slotKey`; two simultaneous requests for the same slot produce one `201` and one `409`.
- Cancellation and rescheduling with a configurable safety window.
- Validation at the edge, consistent error mapping for Prisma error codes, request throttling on auth routes.
- OpenAPI documentation at `/docs`, generated from the DTOs.
- A dependency-free demo frontend in `web/` (vanilla HTML, CSS and JavaScript).
- Unit tests for the pure rules and end-to-end tests against a real PostgreSQL database, including a concurrency test.

## Architecture

```mermaid
flowchart LR
  client[Client] -->|HTTP| api[NestJS API]
  subgraph api[NestJS API]
    auth[Auth]
    users[Users]
    providers[Providers]
    slots[Slots]
    bookings[Bookings]
  end
  auth --> db[(PostgreSQL)]
  users --> db
  providers --> db
  slots --> db
  bookings --> db
  bookings -->|validates candidate| slots
  slots -->|pure calculation| generator[slot-generator]
```

The project is a modular monolith. `SlotsService` reads the schedule and busy intervals, then hands them to a pure `generateSlots()` function. `BookingsService` reuses the same function to validate a requested start time, so availability and booking can never disagree.

## Data model

```mermaid
erDiagram
  User ||--o| ProviderProfile : has
  User ||--o{ Booking : places
  User ||--o{ RefreshToken : owns
  ProviderProfile ||--o{ Service : offers
  ProviderProfile ||--o{ WorkingHour : defines
  ProviderProfile ||--o{ Booking : receives
  Service ||--o{ Booking : booked_as

  User {
    string id PK
    string email UK
    string passwordHash
    enum role
  }
  ProviderProfile {
    string id PK
    string userId UK
    string title
  }
  Service {
    string id PK
    string providerId FK
    int durationMin
    int priceToman
  }
  WorkingHour {
    int weekday
    int startMinute
    int endMinute
  }
  Booking {
    string id PK
    datetime startsAt
    datetime endsAt
    enum status
    string slotKey UK
  }
```

## How booking stays correct

1. A slot must match a working window, the configured step (`SLOT_STEP_MINUTES`) and leave room for the full service duration.
2. The write happens inside a `Serializable` transaction. Two overlapping bookings with different start times cannot both commit because PostgreSQL aborts one of them (`P2034`).
3. `Booking.slotKey` is unique while the booking is active. A second insert with the same start time fails with `P2002`. Both codes are mapped to `409 Conflict`.
4. Cancelling sets `status = CANCELLED` and `slotKey = NULL`. PostgreSQL treats `NULL`s as distinct in a unique index, so the slot becomes bookable again while the history stays intact.

## Business rules

- Working hours are stored as minutes from midnight and interpreted in `APP_TIMEZONE`.
- Timestamps are stored and returned in UTC; clients send ISO-8601 and can convert locally.
- Customers may cancel or reschedule at least `CANCELLATION_WINDOW_HOURS` before the start. Providers and admins are not limited by this window.
- A provider cannot book their own service.
- A booking can be marked `COMPLETED` only after its start time has passed.
- Services are soft-deleted so past bookings keep their data.

## API

All routes are prefixed with `/api`. Swagger UI: `http://localhost:3000/docs`.

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/api/health` | Public | Liveness and database connectivity |
| POST | `/api/auth/register` | Public | Register as customer or provider |
| POST | `/api/auth/login` | Public | Get an access and a refresh token |
| POST | `/api/auth/refresh` | Public | Rotate the refresh token |
| POST | `/api/auth/logout` | Public | Revoke a refresh token |
| GET | `/api/users/me` | Authenticated | Current profile |
| PATCH | `/api/users/me` | Authenticated | Update full name |
| GET | `/api/providers` | Public | Active providers with services |
| GET | `/api/providers/:id` | Public | Provider profile, services, schedule |
| GET | `/api/providers/:providerId/slots` | Public | Free start times for a service and date |
| GET | `/api/providers/me/services` | Provider | Own services |
| POST | `/api/providers/me/services` | Provider | Create a service |
| PATCH | `/api/providers/me/services/:serviceId` | Provider | Update or toggle a service |
| DELETE | `/api/providers/me/services/:serviceId` | Provider | Deactivate a service |
| GET | `/api/providers/me/schedule` | Provider | Weekly working hours |
| PUT | `/api/providers/me/schedule` | Provider | Replace weekly working hours |
| POST | `/api/bookings` | Customer, admin | Book a slot |
| GET | `/api/bookings/me` | Authenticated | Own bookings, paginated |
| GET | `/api/bookings/incoming` | Provider | Bookings assigned to the provider |
| GET | `/api/bookings/:id` | Owner, provider, admin | One booking |
| PATCH | `/api/bookings/:id/reschedule` | Owner, provider, admin | Move to another slot |
| DELETE | `/api/bookings/:id` | Owner, provider, admin | Cancel |
| POST | `/api/bookings/:id/complete` | Provider, admin | Mark a started booking as completed |

## Getting started

### Docker Compose

```bash
cp .env.example .env
docker compose up --build
```

The stack runs PostgreSQL, applies migrations in a dedicated `migrate` service, then starts the API on port 3000. Load the sample data once:

```bash
docker compose --profile tools run --rm seed
```

### Local development

```bash
npm install
cp .env.example .env
docker compose up -d db

npm run prisma:migrate
npm run db:seed
npm run start:dev
```

Swagger: `http://localhost:3000/docs` · Health: `http://localhost:3000/api/health`

## Frontend

`web/` contains a small demo UI written in plain HTML, CSS and JavaScript. It has no build step and no dependencies: log in, pick a service, choose a free slot, and manage your bookings.

```bash
npm run web
```

Open `http://localhost:5173`. The page calls `http://localhost:3000/api` by default; pass another base with `?api=http://host:port/api` if needed. CORS is enabled on the API for this cross-origin demo.

The UI covers login and registration, the provider list, slot selection, booking and cancellation. Provider and admin workflows stay in Swagger on purpose, so the frontend remains a thin layer over the API.

## Seed data

| Account | Password | Role |
| --- | --- | --- |
| `admin@nobat.dev` | `Admin123!` | Admin |
| `customer@nobat.dev` | `Seed123!` | Customer |
| `sara@nobat.dev` | `Seed123!` | Provider |
| `reza@nobat.dev` | `Seed123!` | Provider |

Register a customer through the API or Swagger, then use the slot endpoint to get a real timestamp.

## Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | — | PostgreSQL connection string |
| `PORT` | `3000` | HTTP port |
| `JWT_ACCESS_SECRET` | — | Access token secret, at least 16 characters |
| `JWT_ACCESS_TTL_MINUTES` | `15` | Access token lifetime |
| `REFRESH_TOKEN_TTL_DAYS` | `7` | Refresh token lifetime |
| `APP_TIMEZONE` | `Asia/Tehran` | Timezone used to interpret working hours |
| `CANCELLATION_WINDOW_HOURS` | `2` | Customer cancellation/reschedule margin |
| `SLOT_STEP_MINUTES` | `15` | Distance between two candidate start times |
| `THROTTLE_TTL_SECONDS` | `60` | Rate-limit window |
| `THROTTLE_LIMIT` | `100` | Requests per window |

A misconfigured environment stops the process at boot instead of failing later.

## Testing

```bash
npm test        # unit tests, no database required
npm run test:e2e
```

The end-to-end suite expects the `nobat_test` database, which the compose init script creates. Apply migrations once:

```bash
DATABASE_URL="postgresql://nobat:nobat@localhost:5432/nobat_test?schema=public" npx prisma migrate deploy
```

Covered scenarios include registration and duplicate emails, role enforcement, schedule validation, slot generation across timezones, booking, double booking, two concurrent requests for the same slot, cancellation and rebooking, rescheduling, refresh-token rotation and reuse detection.

## Project structure

```text
src/
  auth/          register, login, refresh, logout, JWT strategy
  users/         profile endpoints and the public user projection
  providers/     services, weekly schedule, public provider endpoints
  slots/         pure slot generator and availability endpoint
  bookings/      booking lifecycle and the cancellation policy
  common/        guards, decorators, filters, pagination
  config/        typed config service and env validation
  prisma/        Prisma module and health ping
prisma/
  schema.prisma
  migrations/
  seed.ts
test/
  app.e2e-spec.ts
web/
  index.html
  styles.css
  app.js
  server.mjs
```

## Design decisions

- **Computed slots over stored slots.** One source of truth, no background job to rebuild availability, and schedule changes apply immediately.
- **Database guarantees over application checks.** The overlap check alone can race; the unique key and serializable isolation close the gap.
- **Refresh tokens are opaque and hashed.** No second JWT secret, and a database leak does not expose live sessions. Rotation is single-use.
- **UTC storage, one business timezone.** Working hours are business data, so they are interpreted in `APP_TIMEZONE`; the API never guesses.
- **Migrations run as a separate compose service.** The runtime image stays small and the deployment order is explicit.
- **Thin controllers, testable rules.** Slot generation, schedule validation and cancellation policy are pure functions with their own tests.

## Out of scope

Deliberately left out to keep the project small and readable: payments, SMS/email reminders, waitlists, per-provider timezones, an admin UI, queues, caching and multi-tenancy.

## Roadmap

- Notification worker for confirmations and reminders.
- Waitlist when a slot is released.
- Per-provider timezone and holidays.
- Metrics and structured request logging.

## License

MIT
