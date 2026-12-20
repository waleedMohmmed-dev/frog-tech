# FrogTech — Personal Work Management System

Private, single-owner, **local-first** work management app built with Next.js 16 (App Router), React 19, TypeScript, and Tailwind CSS 4. Arabic RTL interface.

## Features

- **Projects** — CRUD, categories, statuses, preview images (local Blob storage + OG fetch), client linking.
- **Clients** — CRUD, project statistics, safe unlink-on-delete, name-match linking.
- **Project workspace** — progress tracking, timeline events, milestones, notes, activity history.
- **Finances** — agreed project prices, payment records (confirmed / pending / cancelled), per-currency balances, payment methods (cash, bank transfer, InstaPay, Vodafone Cash, card, other).
- **Analytics** — revenue trends, project/client breakdowns, date-range filters — all computed from real records.
- **Backup/Restore** — full JSON export/import including images as data URLs (backup format v2, backward compatible).

## Data & privacy

- All data lives in **IndexedDB inside the browser** (`pwms-db`). There is no backend, no cloud database, no external APIs.
- Data does **not** sync between devices or browsers automatically — use Settings → Backup to move data.
- Authentication is client-side only (PBKDF2-SHA256, 7-day session). It protects casual access on a shared device; it is **not** server-enforced security.
- `robots: noindex` is set — the app is not meant for search engines.

## Development

```bash
npm install
npm run dev     # http://localhost:3000
npm run build   # production build
```

## Deployment

Standard Next.js app — deploy to Vercel (recommended), Netlify, or any Node host. No environment variables or secrets are required.

## License

Private project — all rights reserved.
