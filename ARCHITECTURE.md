# Architecture

## Overview

```mermaid
flowchart LR
  B[Browser<br>React app] -->|"every request, one address"| V{Vercel<br>routing}
  V -->|"/api/*"| A[Spring Boot<br>container]
  V -->|everything else| F[Built React files]
  A -->|TLS| P[(PostgreSQL<br>Supabase)]
  B -->|map tiles| M[Mapbox]
  A & B -.->|errors, no personal data| S[Sentry]
```

The browser only talks to one address, so the session cookie belongs to one site and no cross-site access (CORS) is needed. The browser never talks to the database.

## Backend

Code is grouped by feature: `trips`, `villas`, `contacts`, `transport`, `finance`, `staff`, `auth` and so on. Inside a feature:

| Layer | Job | Example |
|---|---|---|
| Controller | Address, input checks, JSON | `TripController` |
| Service | Business rules, permissions, transactions, audit | `TripService` |
| Policy | Who may do what | `TripPolicy` |
| Repository | SQL with parameters | `TripRepository` |

Interfaces exist only where a real replacement is likely:

| Interface | Now | Later |
|---|---|---|
| `PaymentGateway` | `TestPaymentGateway`, simulated | A payment provider |
| `CrmClient` | `MockCrmClient` | A real CRM |
| `FeeCalculator` | `StandardFeeCalculator` | Rules for another country |
| `Notifier` | `LogNotifier` | Email |
| `EmailSender` | `SmtpEmailSender`, for sign-up codes | An email service |

We use Spring's `JdbcClient` with plain SQL instead of JPA. The rules rely on PostgreSQL features (exclusion constraints, row locks) that JPA hides, and the app starts faster.

## How double booking is prevented

1. The service locks the villa row (`select ... for update`), then looks for overlapping stays and closed dates. This gives a clear message.
2. The table has an exclusion constraint. PostgreSQL itself refuses two overlapping stays, whatever the code does.

Vehicles work the same way. `DoubleBookingRaceTest` books from several threads at once and checks that exactly one succeeds.

An end date is the day the villa is free again, so one party may leave and another arrive on the same day.

## Database

Tables are in a private schema named `solmare`. Flyway creates and updates them when the app starts.

```mermaid
erDiagram
  STAFF ||--o{ TRIPS : "looks after"
  STAFF ||--o{ AUDIT_LOG : "did"
  STAFF ||--o{ PASSWORD_LINKS : "gets"
  CONTACTS ||--o{ TRIPS : "guest of"
  CONTACTS ||--o{ VILLAS : "owns"
  CONTACTS ||--o{ CONTACT_PREFERENCES : "has"
  CONTACTS ||--o{ CRM_SYNC_LOG : "sent in"
  VILLAS ||--o{ TRIPS : "booked for"
  VILLAS ||--o{ VILLA_CLOSURES : "closed on"
  VILLAS ||--o{ VILLA_PHOTOS : "shown by"
  VILLAS ||--o{ VILLA_AMENITIES : "offers"
  AMENITIES ||--o{ VILLA_AMENITIES : "listed in"
  TRIPS ||--o{ TRIP_STATUS_HISTORY : "moved through"
  TRIPS ||--o{ TRIP_FEE_LINES : "priced by"
  TRIPS ||--o{ TRANSFERS : "needs"
  TRIPS ||--o{ PAYMENTS : "paid by"
  VEHICLES ||--o{ TRANSFERS : "used for"

  TRIPS {
    uuid id PK
    int number UK
    uuid villa_id FK
    uuid guest_id FK
    uuid concierge_id FK
    date start_date
    date end_date
    text status
  }
  VILLAS {
    uuid id PK
    text name
    int max_guests
    bigint nightly_cents
    uuid owner_id FK
  }
  CONTACTS {
    uuid id PK
    text name
    text kind
    text id_document_encrypted
    text home_address_encrypted
  }
  TRIP_FEE_LINES {
    uuid trip_id PK
    int position PK
    text label
    bigint cents
  }
  TRANSFERS {
    uuid id PK
    uuid trip_id FK
    uuid vehicle_id FK
    date day
    time leaves
    time until
  }
  PAYMENTS {
    uuid id PK
    uuid trip_id FK
    bigint cents
    text status
  }
```

Not drawn, because they link to nothing: `fee_rules`, `feature_flags`, `tasks`, `sign_in_attempts`, `sign_up_codes`, `sample_data_loads` and the two Spring Session tables.

The design is normalised: each fact is stored once. The one deliberate copy is `trip_fee_lines`. It keeps the price a guest was quoted, even when a fee rule changes later.

## Frontend

- `src/features` has the pages, grouped like the backend. `src/components` has shared parts.
- Pages use the `Api` interface. `restApi` calls the server. `mockApi` replaces it in tests and design checks, and is left out of the real build.
- The browser hides what a role may not do, for convenience only. The server decides.

## Operations

- **Container:** `backend/Dockerfile.vercel`, two build stages, does not run as root.
- **Health check:** `/api/health`.
- **Logs:** one JSON object per line (Elastic Common Schema), without personal data. They could be sent to CloudWatch or Grafana Loki unchanged.
- **CI:** GitHub Actions runs lint, all tests against a real PostgreSQL, both builds, and a full booking in Chrome against the deployment image.
- **On AWS** the same container could run on ECS Fargate with RDS for PostgreSQL, CloudWatch for logs and alarms, and Grafana for charts. We did not build this, because it costs money.
