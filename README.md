# Solmare

A back-office web application for the operations and concierge staff of a luxury villa rental company. It covers trips, villas, contacts, vehicles, fees and payments. This is a student Web Technologies semester project. All guests, staff and villas are invented.

## Status

| Part | State |
|---|---|
| All pages | Done, and approved by the team |
| Backend and database | Done |
| Pages connected to the server | Done. A full booking runs in Chrome against the real server on every push. |
| Villa map | Built, but not tested with a real Mapbox token yet |
| Live site | <https://solmare-sandy.vercel.app>, on Vercel and Supabase ([how it was set up](docs/DEPLOYMENT.md)). Ask the team for a sample account. |

More to read: [architecture and ER diagram](ARCHITECTURE.md), [security](SECURITY.md), [viva notes](VIVA-NOTES.md), [AI decision log](AI-DECISION-LOG.md), [moving the old data](docs/migration/README.md).

## Team

| Name | Roll number |
|---|---|
| _To be added by the team_ | |

## Technology

- **Frontend:** React 19, TypeScript, Vite. Three.js is used only at development time, to render the villa pictures.
- **Backend:** Java 25, Spring Boot 4.2, Spring Security, Spring Session
- **Database:** PostgreSQL with Flyway migrations, on Supabase when deployed
- **Services:** Vercel hosting, Mapbox maps, Sentry error reports

## What it does

- **Trips:** search and filter, create, edit, cancel, status timeline, and a four-week calendar
- **Villas:** gallery, amenities, closed dates, a search for free villas, and a map
- **People:** guests and owners with booking history and preferences
- **Transport:** vehicles, and transfers linked to trips
- **Money:** taxes and fees worked out automatically, and simulated payments and refunds
- **Accounts:** sign up with name, email and password, confirm with a code sent by email, and start as Concierge
- **Administration:** staff accounts, feature flags, a simulated CRM sync and an audit log

| Role | Can do |
|---|---|
| Admin | Everything |
| Operations | Manage trips, villas, contacts, vehicles and test payments. Views fee rules. No administration pages. |
| Concierge | Views all trips and edits only their own. Books transfers for those trips. Updates guest preferences, without seeing ID documents or home addresses. |

The server enforces these rules on every request. The browser only hides what would be refused.

## Screenshots

| Desktop | Phone |
|---|---|
| ![Dashboard on a laptop](docs/screenshots/dashboard-laptop.jpg) | ![Dashboard on a phone](docs/screenshots/dashboard-phone.jpg) |
| ![Sign in on a laptop](docs/screenshots/sign-in-laptop.jpg) | ![Sign in on a phone](docs/screenshots/sign-in-phone.jpg) |
| ![Trip calendar on a laptop](docs/screenshots/calendar-laptop.jpg) | ![Trip calendar on a phone](docs/screenshots/calendar-phone.jpg) |
| ![Trip on a laptop](docs/screenshots/trip-laptop.jpg) | ![Trip on a phone](docs/screenshots/trip-phone.jpg) |
| ![Villas on a laptop](docs/screenshots/villas-laptop.jpg) | ![Villas on a phone](docs/screenshots/villas-phone.jpg) |
| ![Menu on a laptop](docs/screenshots/menu-laptop.jpg) | ![Menu on a phone](docs/screenshots/menu-phone.jpg) |

## Run it

You need Node.js 22.12 or newer, Java 25 and PostgreSQL 15 or newer.

**1. Database.** `sh backend/scripts/local-db.sh start` makes a private PostgreSQL in `backend/.local-db` on port 5433. Set `PG_BIN` if PostgreSQL's programs are not on your path. Any other empty database works too: set `DB_URL`, `DB_USER` and `DB_PASSWORD`.

**2. Backend.** Choose your own sample password, at least 12 characters. Keep the key, or the encrypted fields become unreadable.

```sh
cd backend
export FIELD_ENCRYPTION_KEY=$(openssl rand -base64 32)
export SAMPLE_DATA=once SAMPLE_PASSWORD=...
./mvnw spring-boot:run
```

The tables and sample data are created on the first start. The health check is at `http://localhost:8080/api/health`.

**3. Frontend.**

```sh
cd frontend
npm ci
npm run dev
```

Sign in as `admin@solmare.example`, `operations@solmare.example` or `concierge@solmare.example` with your sample password. `npm run dev:sample` shows the pages without a server or database.

All settings are listed in [.env.example](.env.example). The villa map needs `VITE_MAPBOX_TOKEN` in `frontend/.env.local`. Without it, the page lists the addresses.

On Windows, if Maven reports `PKIX path building failed`, an antivirus is inspecting HTTPS traffic. Set `MAVEN_OPTS=-Djavax.net.ssl.trustStoreType=Windows-ROOT` so Java trusts the same certificates as Windows.

## Tests

```sh
cd frontend && npm run lint && npm test && npm run build
cd backend && ./mvnw verify
```

The backend tests need the database `solmare_test`, which the script above also makes. They wipe it, and refuse to run on a database whose name does not end in `_test`.

These need Chrome:

| Command, in `frontend` | Does | First run |
|---|---|---|
| `npm run walkthrough` | A booking from start to end, as all three roles | `npm run build:sample` |
| `npm run walkthrough -- --live` | The same against the real server | `npm run build`, start the backend, set `SAMPLE_PASSWORD` |
| `npm run check:pages` | Layout and accessibility of every page at four sizes. Also takes `--live`. | as above |
| `npm run screenshots` | The pictures for this file | `npm run build:sample` |

`npm run render:villa` makes the villa pictures again after a change in `frontend/tools/villa`.

## Deviations from the requirements

| Requirement | What we use | Reason |
|---|---|---|
| Ruby on Rails | Java and Spring Boot | Set in the project brief |
| Inertia.js | React with a REST API | Inertia is built around server frameworks such as Rails and Laravel. **Professor's approval is still to be confirmed.** |
| Pundit | Spring Security with policy classes | The Java equivalent |
| AWS, CloudWatch and Grafana | Container, health check, structured logs and CI. No AWS account. | The brief asks for awareness only, and AWS can cost money |
| Rails encrypted sessions | httpOnly cookie sessions stored in PostgreSQL | They survive server restarts and can be ended at once |

## Photographs

From Unsplash, under the free Unsplash License. Photographers are listed in the app under "Photo credits" and in [credits.ts](frontend/src/features/credits/credits.ts).
