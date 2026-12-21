# 📺 vTuber Schedule Tracker

One dashboard for every oshi: **live status + upcoming streams** across YouTube and Twitch.

## Features

- **🔴 Live now** — who's streaming right now, with viewer counts
- **🗓️ Unified timeline** — upcoming streams grouped by day (Today / Tomorrow / …) in your local timezone
- **➕ Follow list** — add channels by `@handle`, channel URL, or Twitch login (stored in localStorage)
- **🔁 Auto-refresh** — dashboard polls every 60s
- **💰 Quota-aware** — server-side 5-minute cache on every provider call + a running YouTube quota counter (search.list costs 100 units/call; the free tier is 10,000/day)
- **🧪 Demo mode** — no API keys? The app runs fully on sample data so you can explore the UI first

## Setup

```bash
npm install
cp .env.example .env.local   # then fill in keys
npm run dev
```

| Key | Where to get it |
|---|---|
| `YOUTUBE_API_KEY` | [Google Cloud Console](https://console.cloud.google.com/) → create project → enable **YouTube Data API v3** → create API key |
| `TWITCH_CLIENT_ID` / `TWITCH_CLIENT_SECRET` | [dev.twitch.tv/console](https://dev.twitch.tv/console) → register an app (OAuth redirect `http://localhost` is fine) |

Restart `npm run dev` after adding keys. Without keys the app runs in demo mode.

## Architecture

```
src/
├── app/
│   ├── page.tsx                 # Dashboard: live + upcoming timeline
│   ├── channels/page.tsx        # Manage follows
│   └── api/
│       ├── schedule/route.ts    # POST → aggregated schedule (demo fallback)
│       └── resolve/route.ts     # POST → handle/URL → canonical channel
├── components/Nav.tsx
└── lib/
    ├── types.ts                 # Channel / ScheduleItem contracts
    ├── cache.ts                 # In-memory TTL cache + YouTube quota counter
    ├── youtube.ts               # Data API v3 provider (search + videos)
    ├── twitch.ts                # Helix provider (client-credentials token flow)
    └── useChannels.ts           # localStorage-backed follows hook
```

### Design notes (talking points for interviews)

- **Why server-side caching?** YouTube `search.list` costs 100 quota units; a naive client-side poll of 10 channels every 60s would burn the daily quota in ~17 minutes. The server caches per channel for 5 min and the client polls the server.
- **Graceful degradation**: each channel fetches independently (`Promise.all` + per-channel try/catch) — one API outage doesn't kill the dashboard.
- **Twitch auth**: app access token via client-credentials flow, cached until 5 min before expiry — no user OAuth needed for public schedule reads ([docs](https://dev.twitch.tv/docs/api/schedule/)).
- **Demo mode**: same `ScheduleResult` contract, deterministic sample data — UI is fully testable before credentials exist.

## Stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · no client DB (localStorage)

## Roadmap ideas

- [ ] Push notifications when a followed channel goes live (web push + server cron)
- [ ] Timezone picker / multi-timezone display
- [ ] Discord webhook notifier
- [ ] Calendar export (`.ics` per channel)
