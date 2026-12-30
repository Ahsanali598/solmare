# Security

This is a student project with invented data. Do not put real people's data in it.

## What is protected

| Risk | Protection | Tested by |
|---|---|---|
| Stolen passwords | BCrypt hashes. An admin never sees or sets a password: people choose their own through a one-time link (48 hours). | `SignInTest` |
| Password guessing | 5 failures per account and 30 per address in 15 minutes, then refused. An unknown email gets the same answer as a wrong password, after the same work. | `SignInTest` |
| Strangers making accounts | A new person proves their email with a six-number code (15 minutes, 5 tries, stored as a BCrypt hash). With real data (`SAMPLE_DATA` not `daily`) they see nothing until an admin approves them. An email that already has an account gets the same answer on screen. | `SignUpTest` |
| Misuse of our email account | At most 3 codes per email and 10 per address in 15 minutes, and 100 a day in total | `SignUpTest`, except the daily total |
| Stolen sessions | Cookie is HttpOnly, Secure and SameSite=Lax. Sessions end after 8 hours idle or 12 hours in total, and when the password changes. | `SignInTest` |
| Acting outside a role | Denied by default. Services check the role and the individual record. The staff record is read on each request, so a changed role works at once. | `AccessTest` tries every endpoint with every role, and fails if a new one is not listed |
| Another site sending requests (CSRF) | A token must be copied from a cookie into a header | `SignInTest` |
| Another site reading data | No CORS access at all | `SignInTest` |
| SQL injection | Parameters in every query | Code review by AI |
| Script injection (XSS) | React escapes text. A Content Security Policy allows only our own scripts. | The browser walkthrough runs with the policy on |
| Reading private fields from the database | ID documents and home addresses are encrypted with AES-256-GCM. Each value is tied to its contact and field, so it cannot be copied to another. | `ContactPrivacyTest` |
| Staff seeing too much | Concierge staff never receive ID documents or home addresses | `ContactPrivacyTest` |
| Supabase's public API | Private schema, and Row Level Security with no policies on every table except Flyway's own list of migrations. Database keys are only on the server. | `DatabaseProtectionTest`. Still to be checked on the live project. |
| Card theft | There is no card field and no column for one. Payments are simulated. | |
| Hidden changes | The audit log records who, what and when. A trigger refuses edits and deletes. | `DatabaseProtectionTest` |
| Leaks through errors | Answers never contain technical details. Logs hold the error type and place, not the message. Sentry gets no addresses, users or backend messages. | `ErrorReportsTest` |

Secrets are only in environment variables. The repository contains one readable test key, used by tests alone.

## What is not protected

- **Names, emails, phone numbers and notes are not encrypted** by the app. Search needs them. They rely on access control and the encryption of the hosting provider's disks.
- **Losing `FIELD_ENCRYPTION_KEY` loses the encrypted fields.** There is no key rotation.
- **No second sign-in step** (two-factor authentication).
- **Lockout can be misused.** Someone who knows an email can keep that account locked by guessing.
- **The address limit trusts the host.** Vercel sets the visitor's address itself. On a host that passes on what the visitor sends, the limit per address can be avoided. The limit per account still works.
- **Whoever holds the database password can do everything**, including switching off the audit trigger and reading session ids.
- **Two people editing the same record:** the later save wins. Bookings are the exception, because overlaps are always refused.
- **Browser error reports keep the error message.** Our own messages contain no personal data, but a library's message could.
- **Sample accounts:** the sign-in page shows their addresses, but not the password. Anyone who has the password can change the sample data. `SAMPLE_DATA=daily` resets it and keeps the accounts of real people.
- **Open sign-up on the demo:** with `SAMPLE_DATA=daily`, anyone with an email address can enter as Concierge and read the invented guests. Never put real guests in that database.
- **Real emails:** people who sign up give a real name and email address. Remove them when the project ends.
- **No outside security test** has been done.

## Reporting a problem

Open an issue without personal data or details of how to exploit it, and ask the team for a private contact.
