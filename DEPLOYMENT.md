# Deployment Guide

IG LinkDM is a Next.js 16 app deployed on Vercel, backed by Supabase, driven by Meta webhooks.
The entire app runs on Vercel — there is no browser or background-worker dependency.

---

## 1. Supabase

1. Create a Supabase project.
2. Open the SQL editor and run **every** file in [`supabase/migrations`](supabase/migrations) in
   number order, `0001` to `0009`. Only `0002_retention.sql` may be skipped (it needs `pg_cron`; the
   daily Vercel job covers it). Without the others the bot won't answer comments.
3. Grab the project URL and the **service role** key (Settings → API).
4. Locally: copy `.env.example` to `.env.local`, fill in the Supabase values, then seed:
   ```bash
   npm run seed
   ```
5. Edit resources any time in the Supabase table editor (`keyword`, `title`, `resource_url`,
   `active`). Each row needs a `resource_url` or a `message`, and no spaces around the keyword.

## 2. Meta app / Instagram

1. In the [Meta Developer](https://developers.facebook.com) dashboard, create an app with the
   **Instagram** product and connect your Instagram professional account.
2. Generate an Instagram access token with messaging permissions
   (`instagram_business_basic`, `instagram_business_manage_messages`,
   `instagram_business_manage_comments`) → `META_ACCESS_TOKEN`. It must be a **long-lived** token.
3. Note the app secret → `META_APP_SECRET`, and your IG professional account ID →
   `IG_BUSINESS_ACCOUNT_ID`. Use the `user_id` value from
   `graph.instagram.com/me?fields=user_id`, not `id`.
4. Choose any string for `META_VERIFY_TOKEN` (used for the webhook handshake).
5. Configure the webhook:
   - **Callback URL:** `https://<your-app>.vercel.app/api/webhook`
   - **Verify token:** the same `META_VERIFY_TOKEN`
   - **Subscribe** to the `comments` and `messages` fields.
   - Subscribe your account too: send a `POST` to
     `https://graph.instagram.com/v26.0/<IG_BUSINESS_ACCOUNT_ID>/subscribed_apps` with
     `subscribed_fields=comments,messages` and your access token.
   - Switch the app to **Live** mode and get **Advanced Access** for the comments permission. Meta
     does not send comment events otherwise.
6. Set the **Data Deletion Request URL** (App Settings → Basic):
   `https://<your-app>.vercel.app/api/deletion`. This is required for apps that handle user data
   and lets users request erasure through Instagram.

## 3. Deploy to Vercel

1. Push the repo and import it in Vercel (or `vercel` CLI).
2. Add every variable from [`.env.example`](.env.example) in **Project → Settings → Environment
   Variables** (all environments).
3. Deploy. Verify the deployment:
   - Visit `/` — the status page should show every environment variable as **Set**.
   - `GET /api/health` should return `{"status":"ok","env":{"valid":true, ...}}`.
   - "Access token" shows **Not checked yet** until the first daily job has run.
4. Back in the Meta dashboard, the webhook verification should now succeed.

## 4. Daily maintenance

[`vercel.json`](vercel.json) schedules `/api/cron` once a day. It deletes logs, event IDs and
delivery claims older than 7 days, and refreshes the Instagram access token every 7 days so it never
reaches its 60-day expiry. It needs `CRON_SECRET`; check the runs under **Settings → Cron Jobs**.

- Instagram won't refresh a token younger than 24 hours, so the first run may fail once.
- Not on Vercel? Call `/api/cron` daily with the header `Authorization: Bearer <CRON_SECRET>`.

User deletions are handled automatically by the Meta callback at `/api/deletion`; for a manual
request run `npm run delete-user -- <instagram_id>`.

## 5. Smoke test

1. Comment a configured keyword (e.g. `guide`) on one of your Instagram posts from a test account.
2. You should get a public reply and a DM containing the resource link.
3. Comment the same keyword again within 30 minutes → you get a single "already received" note,
   and repeats after that stay silent (no duplicate DMs).

## Environment variables

| Variable                    | Required | Purpose                                          |
| --------------------------- | :------: | ------------------------------------------------ |
| `NEXT_PUBLIC_SUPABASE_URL`  |    ✅    | Supabase project URL                             |
| `SUPABASE_SERVICE_ROLE_KEY` |    ✅    | Supabase service role key (server-only)          |
| `META_APP_SECRET`           |    ✅    | Webhook signature verification                   |
| `META_VERIFY_TOKEN`         |    ✅    | Webhook subscription handshake                   |
| `META_ACCESS_TOKEN`         |    ✅    | Instagram Messaging API token                    |
| `IG_BUSINESS_ACCOUNT_ID`    |    ✅    | IG account that receives events / sends messages |
| `CRON_SECRET`               |    ✅    | Protects `/api/cron`; random, 16+ characters     |
| `META_GRAPH_VERSION`        |    —     | Graph API version (default `v26.0`)              |
| `META_GRAPH_HOST`           |    —     | API host (default `graph.instagram.com`)         |
| `LOG_RETENTION_DAYS`        |    —     | Days to keep logs (default `7`)                  |
