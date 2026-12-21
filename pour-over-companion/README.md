# ☕ Pour-Over Brew Companion

A full-stack PWA for your daily pour-over ritual — recipes, a guided brew timer, bean inventory, a tasting log, and **data analysis**, with **accounts & roles** and **3-language UI**.

## Features

- **⏱️ Guided brew timer** — phase-by-phase cues (bloom → pours → drawdown) with sound + haptic alerts, live water totals, and screen wake-lock while brewing
- **📋 Recipe builder** — dose, ratio, temperature, grind setting, and a custom pour schedule (auto-generated V60-style schedule or fully manual)
- **🫘 Bean inventory** — open/finished bags, roast-date freshness tracking, tasting notes
- **📓 Brew log** — every brew saved with a rating, taste tags, and notes (frozen recipe snapshot so history never rewrites)
- **📊 Data analysis** — rating trend, avg rating per bean, taste-tag frequency, weekday & weekly brew patterns (server-side SQL aggregation + SVG charts)
- **🔐 Login & access rights** — username/password sessions (HttpOnly cookies), two roles:
  - **admin** — manage users, can delete any content
  - **member** — full CRUD on their own data only (enforced server-side, per route)
- **🌍 Language selection** — English / 繁體中文 / 日本語, switchable anywhere, persisted per device
- **🗄️ Database storage** — SQLite (better-sqlite3, WAL) as the single source of truth; the old client-side IndexedDB layer is gone
- **📱 PWA** — installable, offline shell (service worker never caches `/api/*`, so auth-scoped data stays fresh)

## Stack

- Next.js 16 (App Router) + React 19 + TypeScript
- Tailwind CSS 4
- SQLite via better-sqlite3 (schema auto-migrates on boot, seeds an admin account)
- Hand-rolled scrypt password hashing (`node:crypto`), DB-backed sessions
- Lightweight custom i18n (typed dictionaries — a missing translation fails the build)

## Develop

```bash
npm install
npm run dev
```

Open http://localhost:3000 and sign in with **admin / admin123**
(override the seeded password with `ADMIN_PASSWORD=... npm run dev`).

Data lives in `./data/app.db` (git-ignored). Delete it to reset.

## Access control model

| Route | member | admin |
|---|---|---|
| `/`, `/recipes`, `/beans`, `/log`, `/analysis` | own data | own data |
| `/users` (page + `/api/users`) | ❌ 403 / redirect | ✅ CRUD users, roles |
| Other users' content | ❌ 403 on delete/update | ✅ |

Session cookie: `sid`, 30 days, HttpOnly + SameSite=Lax. Password change revokes all of that user's sessions.

## Project structure

```
src/
├── app/
│   ├── login/page.tsx        # Sign in (+ language switcher)
│   ├── (app)/                # Auth-gated area (layout redirects to /login)
│   │   ├── page.tsx          # Brew home: recipe picker + guided timer
│   │   ├── recipes/          # Recipe list, create, edit
│   │   ├── beans/            # Bean inventory
│   │   ├── log/              # Brew history + insights
│   │   ├── analysis/         # Charts & stats
│   │   └── users/            # Admin-only user management
│   └── api/
│       ├── auth/             # login / logout / me
│       ├── recipes|beans|brews/  # CRUD (session + ownership checks)
│       ├── analysis/         # SQL aggregations
│       └── users/            # Admin-only
├── components/               # BrewTimer, RecipeForm, TopBar, Nav…
└── lib/
    ├── db.ts                 # SQLite schema + admin seed
    ├── auth.ts               # Sessions + request guards
    ├── password.ts           # scrypt hash/verify
    ├── i18n.tsx              # Provider/hook (useSyncExternalStore)
    ├── dictionaries.ts       # en / zh / ja (typed against en)
    └── brewing.ts            # Brewing math helpers
```

## Roadmap ideas

- [ ] Brew-by-brew comparison charts (rating over time per bean)
- [ ] Export/import data (JSON backup)
- [ ] Water recipe calculator (TDS/mineral)
- [ ] Share a recipe as a link/QR
