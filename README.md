# IG LinkDM

A lightweight, production-ready Instagram automation. When a user comments or DMs a configured
keyword, the bot delivers the matching resource by DM through the official Meta Instagram Messaging
API — with built-in **anti-spam** so the same person can't be sent the same resource twice in a
short window.

This is **not** a SaaS product and **not** a dashboard — it is one focused workflow, done well.

## Tech stack

- Next.js 16 (App Router) + TypeScript
- Tailwind CSS
- Supabase (users, resources, logs)
- Official Meta Instagram Messaging API + Meta Webhooks
- Deployed on Vercel

## Project structure

```
src/
  app/            App Router pages + API routes
    api/health/   Liveness + environment status endpoint
    api/webhook/  Meta webhook (handshake + events)
    api/deletion/ Meta data deletion callback
    api/cron/     Daily maintenance (purge + token refresh)
  components/     Small presentational components
  lib/            Shared logic (workflow, messaging, intent, repositories)
  types/          Shared TypeScript types
  utils/          Small helpers
supabase/         Migration and seed data
scripts/          One-off / operational scripts
```

## Getting started

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) for the status page (service health + whether
every required env var is configured). The same data is available as JSON at `/api/health`.

## Environment

See [`.env.example`](.env.example) for the required variables (Supabase + Meta Instagram Messaging
API). No Instagram login or scraping credentials are needed.

## Scripts

| Command         | Description                |
| --------------- | -------------------------- |
| `npm run dev`   | Start the local dev server |
| `npm run build` | Production build           |
| `npm run start` | Run the production build   |
| `npm run lint`  | Lint the codebase          |
| `npm run seed`  | Seed example resources     |
| `npm run reels` | List reels and posts with their `media_id` (`npm run reels 10` for the 10 newest reels) |
| `npm run purge` | Delete data past the retention window (7 days) |
| `npm run delete-user -- <id>` | Erase one user's data |

## Database

Run **every** file in [`supabase/migrations`](supabase/migrations) in number order in the Supabase
SQL editor, then `npm run seed`. Only `0002_retention.sql` is optional (it needs `pg_cron`). The bot
does not answer comments if the later migrations are missing.

- **users** — `instagram_id`, `created_at`, `last_interaction`
- **resources** — `keyword`, `title`, `resource_url`, `active`, `media_id`, `message`, `dm_only`,
  `exact_match`
- **logs** — `instagram_id`, `keyword`, `status`, `timestamp`
- **processed_events** — webhook event IDs, so duplicates are ignored
- **delivery_claims** — `instagram_id`, `keyword`; stops simultaneous double DMs
- **api_tokens** — the refreshed Instagram access token (service-role access only)

No username, no follow state, no message/comment text is ever stored or logged. The repository layer in
[`src/lib/repositories`](src/lib/repositories) is the only code that touches the database.

## Meta webhook

[`/api/webhook`](src/app/api/webhook/route.ts):

- **GET** — subscription handshake; echoes `hub.challenge` when `hub.verify_token` matches
  `META_VERIFY_TOKEN`.
- **POST** — validates `X-Hub-Signature-256` against `META_APP_SECRET`, normalizes the payload into
  comment/DM events, and hands each to the workflow.

## Messaging

[`src/lib/meta/messaging.ts`](src/lib/meta/messaging.ts) is the only code that calls the Graph API —
`sendText` and `replyToComment`, with retry on network/5xx errors and the access token sent as a
Bearer header (never in the URL). All user-facing copy lives in configurable, randomized pools in
[`src/lib/messages.ts`](src/lib/messages.ts): comment replies, initial DM greetings, resource
delivery lines, and duplicate-notice messages.

## Workflow

[`src/lib/workflow.ts`](src/lib/workflow.ts) orchestrates everything; the webhook route just
verifies, parses, and hands each event to `handleEvent`.

1. Record the interaction (`instagram_id` + `last_interaction`).
2. Match the message text against active resources. No match → do nothing.
3. **Anti-spam:** if this user already received this resource within the last **30 minutes**, send
   a randomized "you've already got this" note **once**, then stay silent for the rest of the
   window (so repeated comments can't fan out into repeated DMs).
4. Otherwise: deliver the resource in a single DM (randomized greeting + randomized delivery line),
   then post a randomized public comment reply (comments only).
5. **Any comment:** a resource whose keyword starts with `*` (`*`, `*santa`, …) answers every
   top-level comment that matches no other keyword, on the reel in `media_id` or everywhere if that is
   empty. It never answers DMs or replies to comments.
6. **Temporary failures** (database down, rate limits, network) are retried in the background for
   about 90 seconds. Meta is not asked to re-deliver, so an outage longer than that loses the event;
   it is reported in the server logs as `giving up on event`.

## Privacy & data retention

- **Minimal storage.** Only the Instagram ID plus timestamps (`users`) and short-lived event rows
  (`logs`). No username, follow state, or message/comment text.
- **Deletion.** [`/api/deletion`](src/app/api/deletion/route.ts) implements Meta's Data Deletion
  Request callback (verifies the `signed_request`, erases the user's rows, returns the
  required status JSON, or an error if the erase failed). [`/deletion`](src/app/deletion/page.tsx) is the status page.
  For manual GDPR/CCPA requests: `npm run delete-user -- <instagram_id>`.
- **Retention.** [`/api/cron`](src/app/api/cron/route.ts) runs daily through Vercel Cron and
  deletes logs, event IDs and claims older than 7 days (`LOG_RETENTION_DAYS`). Outside Vercel, run
  `npm run purge` on a schedule instead.
- **Access token.** The same job refreshes the 60-day Instagram token weekly and stores it in
  `api_tokens`. Changing `META_ACCESS_TOKEN` overrides the stored one.

## Deployment

See [`DEPLOYMENT.md`](DEPLOYMENT.md) for the full guide: Supabase setup, Meta app/webhook
configuration, Vercel deployment, and a smoke test. The whole app runs on Vercel — there is no
browser/worker dependency.

## Status

Keyword → resource delivery with 30-minute anti-spam; build and lint clean.
