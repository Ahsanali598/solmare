# Solmare

A back-office web application for the operations and concierge staff of a luxury villa rental company. It covers trips, villas, contacts, vehicles, fees and payments. This is a student Web Technologies semester project. All guests, staff and villas are invented.

## Status

| Part | State |
|---|---|
| Project skeleton and CI | Done |
| Design sample: sign in, menu, dashboard | Ready for review, uses mock data |
| Remaining pages | Not started |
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

## Screenshots of the design sample

| Desktop | Phone |
|---|---|
| ![Dashboard on a laptop](docs/screenshots/dashboard-laptop.jpg) | ![Dashboard on a phone](docs/screenshots/dashboard-phone.jpg) |
| ![Sign in on a laptop](docs/screenshots/sign-in-laptop.jpg) | ![Sign in on a phone](docs/screenshots/sign-in-phone.jpg) |
| ![Menu on a laptop](docs/screenshots/menu-laptop.jpg) | ![Menu on a phone](docs/screenshots/menu-phone.jpg) |

## Run it

You need Node.js 22.12 or newer and Java 25.

```sh
cd frontend
npm ci
npm run dev
```

Open the address Vite prints. On the sign-in page, choose a role to fill in the sample details. Add `?state=loading`, `?state=error` or `?state=empty` to the dashboard address to review those screens.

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

After a frontend build, `npm run screenshots` takes screenshots at four screen sizes and checks for sideways scrolling, small tap targets and console errors. `npm run render:villa` makes the villa pictures again after a change in `frontend/tools/villa`. Both need Chrome.

## Deviations from the requirements

| Requirement | What we use | Reason |
|---|---|---|
| Ruby on Rails | Java and Spring Boot | Set in the project brief |
| Inertia.js | React with a REST API | Inertia is built around server frameworks such as Rails and Laravel. **Professor's approval is still to be confirmed.** |
| Pundit | Spring Security with policy classes (planned) | The Java equivalent |
| Rails encrypted sessions | httpOnly cookie sessions stored in PostgreSQL (planned) | Survives server restarts |

## Photographs

From Unsplash, under the free Unsplash License. Photographers are listed in the app under "Photo credits" and in [credits.ts](frontend/src/features/credits/credits.ts).
