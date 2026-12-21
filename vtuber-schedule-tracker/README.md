# 📺 vTuber Schedule Tracker

One dashboard for every oshi: **live status + upcoming streams** across YouTube and Twitch — with **accounts & roles**, **database storage**, **data analysis**, and a **3-language UI**.

## Features

- **🔴 Live now** — who's streaming right now, with viewer counts
- **🗓️ Unified timeline** — upcoming streams grouped by day (Today / Tomorrow / …) in your local timezone
- **➕ Follow list** — add channels by `@handle`, channel URL, or Twitch login; stored per-user in SQLite (legacy localStorage lists migrate automatically on first load)
- **🔁 Auto-refresh** — dashboard polls every 60s
- **📊 Data analysis** — every poll is logged to a `streams` table, powering: streams/week, platform split, busiest weekday, most active channels with avg viewers, and average schedule lead time (how far ahead oshi announce)
- **🔐 Login & access rights** — username/password sessions, **admin** (manage users) vs **member** (own follows only), enforced server-side
- **🌍 Language selection** — English / 繁體中文 / 日本語, switchable anywhere
- **💰 Quota-aware** — server-side 5-minute cache on every provider call + a running YouTube quota counter (`search.list` = 100 units/call; free tier = 10,000/day)
- **🧪 Demo mode** — no API keys? Runs fully on sample data so you can explore the UI first

## Setup

```bash
npm install
cp .env.example .env.local   # then fill in keys
npm run dev
```

Open http://localhost:3001 and sign in with **admin / admin123**
(override with `ADMIN_PASSWORD=... npm run dev`).

| Key | Where to get it |
|---|---|
| `YOUTUBE_API_KEY` | [Google Cloud Console](https://console.cloud.google.com/) → create project → enable **YouTube Data API v3** → create API key |
| `TWITCH_CLIENT_ID` / `TWITCH_CLIENT_SECRET` | [dev.twitch.tv/console](https://dev.twitch.tv/console) → register an app (OAuth redirect `http://localhost` is fine) |

Data lives in `./data/app.db` (git-ignored).

## Architecture

```
src/
├── app/
│   ├── login/page.tsx        # Sign in (+ language switcher)
│   ├── (app)/                # Auth-gated area
│   │   ├── page.tsx          # Dashboard: live + upcoming timeline
│   │   ├── channels/         # Manage follows
│   │   ├── analysis/         # Charts over the streams history
│   │   └── users/            # Admin-only user management
│   └── api/
│       ├── auth/             # login / logout / me
│       ├── channels/         # Per-user follows CRUD
│       ├── schedule/         # Aggregation + stream-history upsert
│       ├── analysis/         # SQL aggregations
│       └── users/            # Admin-only
├── components/               # TopBar, Nav…
└── lib/
    ├── db.ts                 # SQLite schema (users, sessions, channels, streams)
    ├── auth.ts               # Sessions + request guards
    ├── password.ts           # scrypt hash/verify
    ├── cache.ts              # In-memory TTL cache + YouTube quota counter
    ├── youtube.ts            # Data API v3 provider
    ├── twitch.ts             # Helix provider (client-credentials flow)
    ├── i18n.tsx              # Provider/hook
    └── dictionaries.ts       # en / zh / ja (typed against en)
```

### Design notes (talking points for interviews)

- **Why server-side caching?** YouTube `search.list` costs 100 quota units; a naive client-side poll of 10 channels every 60s would burn the daily quota in ~17 minutes. The server caches per channel for 5 min and the client polls the server.
- **Graceful degradation**: each channel fetches independently (`Promise.all` + per-channel try/catch) — one API outage doesn't kill the dashboard.
- **Twitch auth**: app access token via client-credentials flow, cached until 5 min before expiry — no user OAuth needed for public schedule reads ([docs](https://dev.twitch.tv/docs/api/schedule/)).
- **History for analytics**: schedule polls upsert into `streams` (`ON CONFLICT … DO UPDATE`), so analysis gets richer the longer the app runs — without any extra API calls.
- **RBAC**: `member` can only touch their own rows; `admin` manages users. Checks live in every route handler + a server-side layout guard on `/users`.

## Stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · SQLite (better-sqlite3) · custom i18n

## Roadmap ideas

- [ ] Push notifications when a followed channel goes live (web push + server cron)
- [ ] Timezone picker / multi-timezone display
- [ ] Discord webhook notifier
- [ ] Calendar export (`.ics` per channel)
