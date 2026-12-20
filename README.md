# FrogTech — Personal Work Management System

Private, single-owner, **local-first** work management app built with Next.js 16 (App Router), React 19, TypeScript, and Tailwind CSS 4. Arabic RTL interface.

## Features

- **Projects** — CRUD, statuses (in progress / completed / on hold), optional price + currency, preview images (local Blob storage), client linking, website URL.
- **Clients** — CRUD, associated projects, safe unlink-on-delete, name-match linking.
- **Dashboard** — simple overview: project counts, recent projects, quick actions.
- **Backup/Restore** — full JSON export/import including images as data URLs (backup format v2, backward compatible — restores all stores, including records from older versions of the app).

The IndexedDB schema intentionally keeps stores for legacy data (payments, milestones, timeline events, notes, activities) so existing data and backups remain fully preserved even though the UI no longer exposes those features.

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
