# AI decision log

An honest record of how AI was used in this project. Newest entries are at the bottom. "Checked by the team" stays empty until a team member has really done the check.

AI tool: Claude Code (model Claude Opus 5.6), working directly in the repository.

---

## 2026-12-30: Planning

**Asked:** Read the project brief, inspect the folder, and propose the structure, database, pages and timeline.

**Decided**

| Decision | Why | Other options |
|---|---|---|
| Vercel for the frontend and the Spring Boot container | Vercel's documentation (updated 5 December 2026) lists the container runtime as beta on all plans | Render free tier: 512 MB of memory and about a minute to wake up. Kept as the fallback. |
| The browser reaches the API through the frontend's address | Keeps the session cookie first-party | Separate API address, which needs cross-site cookies |
| PostgreSQL exclusion constraints against double booking | Works even when two people save at the same moment | Checking only in Java, which has a race condition |
| React with a REST API instead of Inertia.js | Preference stated in the brief. The professor's approval is not confirmed yet. | A Java Inertia adapter |

**Checked by AI:** installed tools, repository state, and official limits for Vercel, Render, Supabase, Mapbox and Sentry.

**Checked by the team:** the brief was written by the team. The team approved the downloads. The other planning questions are still open.

## 2026-12-30: Project setup

**Asked:** Create the skeleton and make the first push.

**Decided**

| Decision | Why | Other options |
|---|---|---|
| Java 25 (Temurin) in its own folder | Current LTS. The installed Java 24 is not LTS and was left alone. | Java 21, the older LTS |
| TypeScript 6 and ESLint 9 | The lint plugins do not support TypeScript 7 or ESLint 10 yet | Newest versions without linting |
| Every backend address is private unless listed | A forgotten rule fails safely | Listing the private addresses |
| CSS modules with design tokens | Full control of the look, no template feel | Tailwind, a component library |

**Problems and fixes**

- The PC clock was exactly 12 hours slow. Commits use the real time taken from an internet server, so their dates are true. The system clock was not changed.
- Maven failed with a certificate error because Avast antivirus inspects HTTPS traffic. Java now uses the Windows certificate store for these commands. Certificate checks were not turned off.
- Dropped connections left four photos and one npm package incomplete. A check that opens every image found the photos, and a failed build revealed the package. All were downloaded again.

**Checked by the team:** _nothing yet_

## 2026-12-30: Design sample

**Asked:** Build sign in, menu and dashboard as a finished sample for approval.

**Decided**

| Decision | Why | Other options |
|---|---|---|
| Cormorant Garamond for headings, Hanken Grotesk for text | An elegant serif with a clear, readable sans-serif | Fraunces, DM Sans |
| Darker terracotta and brass for small text | The original shades are too light on ivory to read comfortably | Using the original colours everywhere |
| Villa built in 3D with Three.js, then photographed from 41 angles that turn when dragged | Real 3D look with no 3D code in the browser. One picture loads at first, the rest only when someone reaches for it. | Live 3D (built first, then rejected, see below), a downloaded model |
| The menu is a native `<dialog>` | The browser handles Escape, focus and the page behind | A custom panel with hand-written focus handling |
| Mock data sits behind an `Api` interface | The REST version can replace it without changing the pages | Calling mock data directly from pages |

**Problems and fixes**

- The first version drew the villa live in the browser. On the team laptop (Intel UHD 620) it took 9.5 seconds to appear and froze the page for about 8 of them. It was replaced with pictures of the same model. The longest page pause measured afterwards was under 90 ms at all four screen sizes.
- On phones the menu button had no name for screen readers, because its label was hidden completely. The screenshot script failed on it, and it was fixed.
- "New trip" was visible to concierge staff, who may not create trips in the agreed roles. It is now hidden and covered by a test. The server rule comes with the backend.
- The brief's terracotta and brass measured 3.45:1 and 2.54:1 on ivory. Small text needs 4.5:1, so it uses darker shades that measure at least 5.1:1.

**Checked by AI:** 12 interface tests, 3 backend tests, lint, type check and build. Automated checks at 360, 820, 1366 and 1920 px found no sideways scrolling, small buttons or console errors. Not tested on a real phone or in Safari or Firefox.

**Other notes:** Unsplash refused an automated search request, so the photos were chosen from its normal pages. Each photo's licence and photographer was read from its own page.

**Checked by the team:** the design sample was approved on 2026-12-30.

## 2026-12-30: All pages with sample data

**Asked:** After approving the design, complete every page with mock data and check all screen sizes.

**Decided**

| Decision | Why | Other options |
|---|---|---|
| The sample data store follows the business rules | Double bookings, closed dates, full vehicles and wrong amounts show their real messages now. The server will repeat every rule, because browser checks protect nothing. | Pages that always succeed |
| The calendar shows four weeks from this Monday | A calendar month shows almost nothing ahead on the 30th | Calendar months (built first, then changed) |
| The calendar becomes a list on phones | 28 columns do not fit at 360 px without sideways scrolling | A scrolling grid |
| Money is stored as whole cents | Decimal numbers cause rounding errors | Decimal numbers |
| Departure and arrival may share a day | Usual practice for rentals: out at 10:00, in at 16:00 | Blocking the whole day |
| A saved trip keeps its price when a fee rule changes | Guests pay what they were quoted | Recalculating old trips |
| Test payments have no card fields | Nothing sensitive can be typed in by mistake | A fake card form |
| Mapbox loads only when a map is shown | The library is about 535 kB compressed | Loading it with every page |

**Problems and fixes**

- Moving from one page to another crashed the app in current Chrome. `window.scrollTo` now returns a promise there, and React tried to run it as a cleanup function. **The published design sample had this bug too.** The earlier checks missed it because they opened each page by its address. A new walkthrough that clicks through the app found it. It is fixed, has a test, and the walkthrough now runs in CI. An error screen was added so a crash can no longer leave a blank page.
- The "page not found" screen had no main heading. The accessibility check found it.

**Checked by AI:** 46 interface and rule tests, lint, type check and build. 31 page views at 360, 820, 1366 and 1920 px were checked for sideways scrolling, small buttons, cut-off text, console errors and accessibility (axe-core). The walkthrough covers booking, confirming, a declined and an approved payment, a transfer, cancelling, the audit log and hidden private details. Not tested: the map with a real token, a real phone, Safari and Firefox.

**Checked by the team:** the pages were approved on 2026-12-30.

## 2026-12-30: Backend and database

**Asked:** After approving the pages, build the backend and the database.

**Decided**

| Decision | Why | Other options |
|---|---|---|
| Plain SQL with Spring's `JdbcClient` | The rules use PostgreSQL features that JPA hides, and the app starts faster | JPA and Hibernate |
| Lock the villa row, and also use a database constraint | The lock gives a clear message. The constraint is certain. | Only one of the two |
| The session stores only a staff id | A closed account or changed role works on the next request | Storing the role in the session |
| Admins create one-time password links | Nobody but the owner knows a password, and no email service is needed | Admins typing passwords |
| ID documents and home addresses are encrypted in the app | A copy of the database alone does not reveal them. Email and phone stay readable, because search needs them. | Encrypting everything |
| Tables are in a private schema, with Row Level Security | Two locks against Supabase's public API | The `public` schema |
| Sample data can reset daily | Visitors to the live site may change it | Read-only sample accounts |

**Problems and fixes**

- The private test database broke after a stuck command was stopped, and every test hung. It was restarted.
- The CSRF cookie was not sent when the page opened. Spring sends it only when something reads the token. Fixed, and the sign-in tests now use real HTTP, because Spring's test helpers replace this protection.
- A refused request got "not signed in" (401) instead of "not allowed" (403). A test found it.

**Checked by AI:** 56 tests on a real PostgreSQL, including every endpoint with every role and several people booking one villa at the same moment.

**Checked by the team:** _waiting for review_

## 2026-12-30: Connecting everything and preparing deployment

**Asked:** Continue until the project is complete.

**Decided**

| Decision | Why | Other options |
|---|---|---|
| One Vercel project with two services | One address, so cookies stay first-party. Vercel's documentation shows this setup on all plans, as a beta. | Two projects, or Render for the backend |
| Region Dublin for the server (first planned as Frankfurt) | The team created the database in Ireland | Vercel's default, Washington |
| Sentry's data collection is switched off | The current version collects user, cookie and address data unless told not to | The defaults |
| Sample accounts are not shown on the real sign-in page | A public password would let anyone in | Printing it on the page |

**Problems and fixes**

- After signing out, the next person landed on the page the last person had open. The walkthrough found it.
- CI failed while all tests passed locally. One test left data behind that another needed gone, and GitHub ran them in another order. Reproduced by reversing the order, then fixed.
- The first version of the data migration script did not merge customers with the same email. Running it on a trial database showed this.

**Checked by AI:** 54 frontend and 60 backend tests. The full booking in Chrome against the real server and database, here and in CI with the deployment image. All 29 pages against the real server at phone and laptop size, and in sample mode at tablet and large size. The database also starts with an ordinary account, as on Supabase. **Not tested yet:** the live site, the map with a real token, a real phone, Safari and Firefox.

**Checked by the team:** _waiting for review_

## 2026-12-30: Going online

**Asked:** Help put the site online and test it.

**Done by a team member:** created the Supabase project, made and entered all secrets, and deployed on Vercel. The AI filled in only the settings that are not secret.

**Problems and fixes**

- The server stopped three times while starting, because the database password, the encryption key and the sample password each arrived empty or too short. The server's checks named each one in the log. The deployment guide now lists these messages.
- Vercel's log page looked empty, because the clock of the computer in use was 12 hours slow.

**Checked by AI, from outside, without signing in:** the health check, the security headers, HTTPS, 15 private addresses (all refused), five wrong passwords and then the lockout, a request without the CSRF header (refused), no access for other sites, and no database details in the page's code. **Not tested yet:** the pages after signing in on the live site, the map with a real token, a real phone, Safari and Firefox.

**Checked by the team:** _waiting for review_

## 2026-12-30: Creating accounts

**Asked:** The sign-in page did not say how to get an account, and the three sample role buttons had disappeared. Add account creation with a code sent by email, and bring the buttons back.

**Decided**

| Decision | Why | Other options |
|---|---|---|
| An admin must approve each new account | The app holds guests' private details, so proving an email is not enough. The brief did not ask for sign-up. | Access straight after the code |
| The name and password are sent together with the code | Otherwise someone else could choose the password for an email they do not own | Asking for everything first |
| The role buttons fill in only the address | The site is public. The AI had removed the buttons because they also filled in a password. | Showing the password |
| Codes are sent through a Gmail app password | Free, and no new service | An email service, which needs its own domain |

**Problems and fixes:** the daily reset of sample data would have deleted new people's accounts. It now keeps every account that is not a sample.

**Checked by AI:** 67 backend and 55 frontend tests. All pages at phone and laptop size. **Not tested yet:** a real email.

**Checked by the team:** the missing buttons and account creation were reported by a team member. The new pages are _waiting for review_.

**Later the same day:** the team forgot the sample password. A new `SAMPLE_PASSWORD` worked only after the next daily reset, which the AI had overlooked. It now works after a redeploy. The password is still not shown on the page, because anyone could then sign in as admin.

## 2026-12-30: Sign-up like other modern sites

**Asked:** Creating an account did not work properly. It should follow the same steps as other modern sites.

**Decided**

| Decision | Why | Other options |
|---|---|---|
| Name, email and password, then the code, then straight into the app | What people know from other sites. This replaces the approval step for the demo. | Keep the approval step |
| Direct entry only while `SAMPLE_DATA=daily`. Otherwise an admin approves. | A Concierge can read every guest's contact details. That is harmless only with invented guests. | Direct entry always |
| New people start as Concierge | It is the role with the fewest rights. An admin can change it. | Letting people choose a role |

**Problems and fixes:** the server log showed that Gmail refused the site's login, so no code was ever sent. The server now accepts app passwords pasted with spaces, and logs which value looks wrong without showing it. Failed emails no longer use up the limit of 3 codes.

**Checked by AI:** 72 backend and 56 frontend tests, all pages at phone and laptop size, and the full sign-up in Chrome with a stand-in mail server. One browser tab crashed once after sign-up. Three repeats were clean, so the cause is not confirmed. **Not tested yet:** a real email through Gmail.

**Checked by the team:** the fault was reported by a team member. The new steps are _waiting for review_.
