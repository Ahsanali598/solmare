# Solmare

A back-office web application for the operations and concierge staff of a luxury villa rental company. It covers trips, villas, contacts, vehicles, fees and payments. This is a student Web Technologies semester project. All guests, staff and villas are invented.

## Status

| Part | State |
|---|---|
| Project skeleton and CI | Done |
| Design sample: sign in, menu, dashboard | Approved by the team |
| All other pages | Ready for review. They use sample data that resets when the page reloads. |
| Villa map | Built, but not tested with a real Mapbox token yet |
| Backend features and database | Not started. Only the health check and deny-by-default security exist. |
| Deployment | Not started |

## Team

| Name | Roll number |
|---|---|
| _To be added by the team_ | |

## Technology

- **Frontend:** React 19, TypeScript, Vite. Three.js is used only at development time, to render the villa pictures.
- **Backend:** Java 25, Spring Boot 4.2, Spring Security
- **Planned:** PostgreSQL on Supabase with Flyway, Vercel hosting, Mapbox, Sentry

## What it does

- **Trips:** search and filter, create, edit, cancel, status timeline, and a four-week calendar
- **Villas:** gallery, amenities, closed dates, a search for free villas, and a map
- **People:** guests and owners with booking history and preferences
- **Transport:** vehicles, and transfers linked to trips
- **Money:** taxes and fees worked out automatically, and simulated payments and refunds
- **Administration:** staff accounts, feature flags, a simulated CRM sync and an audit log

| Role | Can do |
|---|---|
| Admin | Everything |
| Operations | Manage trips, villas, contacts, vehicles and test payments. Views fee rules. No administration pages. |
| Concierge | Views all trips and edits only their own. Books transfers for those trips. Updates guest preferences, without seeing ID documents or home addresses. |

These rules run in the browser on sample data for now. They protect nothing until the server enforces them in the backend phase.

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

You need Node.js 22.12 or newer and Java 25.

```sh
cd frontend
npm ci
npm run dev
```

Open the address Vite prints. On the sign-in page, choose a role to fill in the sample details. Add `?state=loading`, `?state=error` or `?state=empty` to any page's address to review those screens.

The villa map needs a Mapbox public token as `VITE_MAPBOX_TOKEN` in `frontend/.env.local`. Without one, the map page lists the addresses.

```sh
cd backend
./mvnw spring-boot:run
```

The health check is at `http://localhost:8080/actuator/health`.

On Windows, if Maven reports `PKIX path building failed`, an antivirus is inspecting HTTPS traffic. Set `MAVEN_OPTS=-Djavax.net.ssl.trustStoreType=Windows-ROOT` so Java trusts the same certificates as Windows.

## Tests

```sh
cd frontend && npm run lint && npm test && npm run build
cd backend && ./mvnw verify
```

After a frontend build:

- `npm run walkthrough` follows a booking from start to end in Chrome, across all three roles.
- `npm run check:pages` opens every page at four screen sizes and checks layout, console errors and accessibility.

`npm run screenshots` takes screenshots at four screen sizes and checks for sideways scrolling, small tap targets and console errors. `npm run render:villa` makes the villa pictures again after a change in `frontend/tools/villa`. All of these need Chrome.

## Deviations from the requirements

| Requirement | What we use | Reason |
|---|---|---|
| Ruby on Rails | Java and Spring Boot | Set in the project brief |
| Inertia.js | React with a REST API | Inertia is built around server frameworks such as Rails and Laravel. **Professor's approval is still to be confirmed.** |
| Pundit | Spring Security with policy classes (planned) | The Java equivalent |
| Rails encrypted sessions | httpOnly cookie sessions stored in PostgreSQL (planned) | Survives server restarts |

## Photographs

From Unsplash, under the free Unsplash License. Photographers are listed in the app under "Photo credits" and in [credits.ts](frontend/src/features/credits/credits.ts).
