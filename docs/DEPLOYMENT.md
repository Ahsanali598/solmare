# Putting Solmare online

Everything here is on free plans. **If any page asks for a payment card, stop.**

Never put a password or key in the repository, a chat or a screenshot. Type them only into the pages named here, and keep a copy in a password manager.

## 1. Database: Supabase

1. Sign in at <https://supabase.com/dashboard> and choose **New project**.
2. Name: `solmare`. Region: **West EU (Ireland)**, because `vercel.json` runs the server in Dublin (`dub1`). If you choose another region, change `regions` there to the nearest one. Generate the database password and save it. Plan: **Free**.
3. When the project is ready, choose **Connect** at the top, then **Session pooler**. Note the host, port `5432`, and the user, which looks like `postgres.abcdefgh`.

Do not use "Direct connection". On the free plan it needs IPv6.

## 2. Two secrets

Run these in Git Bash and save both results in your password manager:

```sh
openssl rand -base64 32   # FIELD_ENCRYPTION_KEY
openssl rand -hex 12      # SAMPLE_PASSWORD
```

## 3. Map: Mapbox (optional)

Mapbox may ask for a card when you sign up. If it does, skip this step: the map page then lists the addresses.

1. At <https://account.mapbox.com/access-tokens/>, choose **Create a token** and keep only the public scopes.
2. After step 5, add your site's address under **URL restrictions**.

## 4. Error reports: Sentry (optional)

At <https://sentry.io>, make two projects on the free Developer plan: one for **Browser JavaScript** and one for **Java**. Copy each project's DSN.

## 5. Hosting: Vercel

1. Sign in at <https://vercel.com/new> with GitHub, on the **Hobby** plan. Import the `solmare` repository.
2. Leave **Root Directory** as the top of the repository. `vercel.json` describes both parts.
3. Under **Environment Variables**, add:

| Name | Value |
|---|---|
| `DB_URL` | `jdbc:postgresql://HOST:5432/postgres?sslmode=require`, with the host from step 1 |
| `DB_USER` | The user from step 1 |
| `DB_PASSWORD` | The database password |
| `DB_POOL_SIZE` | `3` |
| `FIELD_ENCRYPTION_KEY` | From step 2 |
| `SAMPLE_DATA` | `daily` |
| `SAMPLE_PASSWORD` | From step 2 |
| `PORT` | `8080` |
| `VITE_MAPBOX_TOKEN` | Optional, from step 3 |
| `SENTRY_DSN` | Optional, the Java DSN |
| `VITE_SENTRY_DSN` | Optional, the browser DSN |

Choose **Production** only for all of them. Otherwise previews of other branches would use the same database.

4. Choose **Deploy**. Then open `https://YOUR-ADDRESS/api/health`. It should say `"status":"UP"`.

After that, every push to `main` updates the site.

## Good to know

- The server sleeps after about 5 minutes without visitors, and the next visit waits while it starts. **Open the site a minute before the viva.**
- Vercel's free plan includes 4 hours of processor time a month. If it runs out, the site can stop for up to 30 days.
- Supabase pauses a free project after about a week without use. Open the site during the week before the viva, or choose **Restore project** in Supabase.
- With `SAMPLE_DATA=daily`, everything typed in is wiped on the first start of each day.

## Sign-up emails (optional)

Without this, the "Create an account" page tells people to ask an admin.

1. Best use a separate Gmail account made for the project, because people who sign up see its address.
2. Turn on **2-Step Verification** at <https://myaccount.google.com/security>.
3. At <https://myaccount.google.com/apppasswords>, make an app password named `Solmare`.
4. In Vercel, add `MAIL_USER` (the Gmail address) and `MAIL_PASSWORD` (the 16-letter app password, not the normal Gmail password), for **Production** only. Then redeploy.
5. If the page says "Our email isn’t working right now", Gmail refused the login. Look in Vercel under **Logs** for `The email account refused the login`. It says which value looks wrong. Changing the Google password also cancels app passwords, so make a new one.

With `SAMPLE_DATA=daily`, new people start at once as Concierge. Otherwise an admin approves them in **Staff accounts**.

## If you forget the sample password

In Vercel, edit `SAMPLE_PASSWORD`, enter a new one of at least 12 characters, and redeploy. With `SAMPLE_DATA=daily`, it then works for Admin, Operations and Concierge.

## If the server does not start

`/api/health` then shows `FUNCTION_INVOCATION_FAILED`. Open **Logs** in the Vercel project and look for the last `ERROR`:

| Message | Fix |
|---|---|
| `no password was provided` | `DB_PASSWORD` is empty |
| `Set FIELD_ENCRYPTION_KEY to 32 random bytes` | The key is empty or has the wrong length. It has 44 characters and ends with `=`. |
| `Set SAMPLE_PASSWORD to at least 12 characters` | It is empty or too short |

After changing a variable, choose **Redeploy**. The logs page looks empty if your computer's clock is wrong.

## If Vercel cannot run the backend

Its container support is a beta. Render's free plan is the fallback:

1. At <https://dashboard.render.com>, choose **New**, then **Web Service**, and pick the repository.
2. Root Directory `backend`, Language **Docker**, Dockerfile Path `./Dockerfile.vercel`, Region **Frankfurt**, Instance Type **Free**, Health Check Path `/api/health`.
3. Add the same variables, without the `VITE_` ones.
4. In `vercel.json`, remove the `backend` service and send `/api/(.*)` to the Render address instead.

Render's free plan has 512 MB of memory, sleeps after 15 minutes, and takes about a minute to wake.

## Teammates

In the repository on GitHub: **Settings**, **Collaborators**, **Add people**, then type their GitHub name. They must accept the invitation. The repository is already public.
