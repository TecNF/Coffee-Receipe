# ☕ Pour-Over Brew Companion

A PWA for your daily pour-over ritual — recipes, a guided brew timer, bean inventory, and a tasting log that helps you dial in your beans.

## Features

- **⏱️ Guided brew timer** — phase-by-phase cues (bloom → pours → drawdown) with sound + haptic alerts, live water totals, and screen wake-lock while brewing
- **📋 Recipe builder** — dose, ratio, temperature, grind setting, and a custom pour schedule (auto-generated V60-style schedule or fully manual)
- **🫘 Bean inventory** — open/finished bags, roast date freshness tracking, tasting notes
- **📓 Brew log** — every brew saved with a rating, taste tags, and notes (frozen recipe snapshot so history never rewrites)
- **📈 Dial-in insights** — which recipe/bean combos score highest across your brews
- **📱 PWA** — installable, offline-first (IndexedDB via Dexie + service worker shell cache)

## Stack

- Next.js 16 (App Router) + React 19 + TypeScript
- Tailwind CSS 4
- Dexie (IndexedDB) for local-first storage — no account, no server, your data stays on device
- Hand-rolled service worker + web manifest

## Develop

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Build

```bash
npm run build
npm start
```

## Project structure

```
src/
├── app/
│   ├── page.tsx          # Brew home: recipe picker + guided timer
│   ├── recipes/          # Recipe list, create, edit
│   ├── beans/            # Bean inventory
│   └── log/              # Brew history + insights
├── components/
│   ├── BrewTimer.tsx     # The guided timer (heart of the app)
│   ├── RecipeForm.tsx    # Recipe create/edit form
│   ├── Nav.tsx           # Bottom tab navigation
│   └── ...
└── lib/
    └── db.ts             # Dexie schema + brewing math helpers
```

## Roadmap ideas

- [ ] Brew-by-brew comparison charts (rating over time per bean)
- [ ] Export/import data (JSON backup)
- [ ] Water recipe calculator (TDS/mineral)
- [ ] Share a recipe as a link/QR
