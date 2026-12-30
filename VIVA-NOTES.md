# Viva notes

Short answers, with the file that proves each one. Every team member should open these files before the viva. **Do not claim you wrote or checked something you did not.** `AI-DECISION-LOG.md` says what AI did.

## Two-minute demonstration

1. Sign in as Operations. Show the dashboard.
2. New trip: choose dates, search for free villas, and enter too many guests to show the rule. Save.
3. Confirm it, take a declined payment, then an approved one. Add a transfer.
4. Sign in as Concierge. Open a guest: ID document and address are hidden.
5. Sign in as Admin. Show the audit log and turn off a feature flag.

## Likely questions

**Why Spring Boot and not Rails?** Our brief set it. The ideas carry over: Active Record becomes repositories, Pundit becomes policy classes, encrypted sessions become server sessions in the database.

**Why not Inertia.js?** Inertia removes the need for an API by joining a server framework to React. We use a REST API, so the two parts are separate and the API can be tested alone. The cost is more code for loading and errors. This is a recorded deviation.

**How do you stop double booking?** Twice: a locked check in `TripService`, and `no_double_booking` in `V1__tables.sql`. *What if two people click at the same time?* The second waits for the lock and is then refused. See `DoubleBookingRaceTest`.

**Why is a check in Java alone not enough?** Two requests can both look, both see the villa free, and both save. This is a race condition.

**How does sign-in work?** The server checks the BCrypt hash and creates a session row. The browser gets a random id in a cookie that JavaScript cannot read. See `SignInService` and `SessionFilter`.

**Why not JWT?** A session can be ended at once, for example when an account is closed. A JWT stays valid until it expires, unless you add a list on the server, which is a session again.

**What is CSRF, and how do you stop it?** Another site makes your browser send a request with your cookies. We need a header that copies a cookie value, and other sites cannot read our cookie.

**Authentication and authorisation?** Who you are (`auth`), and what you may do (`TripPolicy`, `ContactPolicy`, `StaffPolicy`).

**Where is SOLID?** Single responsibility: controller, service, policy, repository. Dependency inversion: `PaymentService` knows only the `PaymentGateway` interface. Open/closed: a real CRM is a new class and no change to `CrmSync`. We avoided interfaces with only one possible use.

**Is the database normalised?** Yes. Amenities are a many-to-many table, preferences and photos have their own tables. `trip_fee_lines` is a deliberate copy, because a quoted price must not change.

**Why whole cents?** `0.1 + 0.2` is not `0.3` in floating point.

**How are fees worked out?** Fixed and per-night rules, and percentages of the stay. See `StandardFeeCalculator` and its test with hand-worked totals.

**What is Row Level Security?** PostgreSQL rules about which rows a user sees. Ours has no policies, so everyone except the app's own account gets nothing. It is a second lock against Supabase's public API.

**What does Flyway do?** Runs numbered SQL files once each, in order, so every database has the same structure.

**How would you move the old SQL Server data?** See `docs/migration`. The old structure there is invented.

**Which accessibility work did you do?** Labels, keyboard use, focus on the first error, contrast, reduced motion, and automatic axe-core checks. Automatic checks do not find everything.

**What would you do next?** Two-factor sign-in, warnings when two people edit the same record, a real CRM and email.

**How did you use AI?** Answer from `AI-DECISION-LOG.md`, honestly, including the mistakes listed there.
