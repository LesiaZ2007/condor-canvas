# Condor

Boards for collecting links, pictures, videos, notes, PDFs, and freehand drawings in one place.

Live at [condor.lastivka.dev](https://condor.lastivka.dev).

## Tech Stack

- **Framework:** Next.js (App Router), React 19, TypeScript
- **State & Storage:** Zustand, IndexedDB (`idb`) for local persistence, Neon Postgres (`@neondatabase/serverless`) and Vercel Blob (`@vercel/blob`) for sync/storage
- **Canvas & Media:** `perfect-freehand`, `pdfjs-dist`, `@mozilla/readability`, `html-to-image`, `jspdf`
- **Deployment:** Cloudflare Workers via `@opennextjs/cloudflare` (`wrangler.jsonc`)
- **Testing:** Vitest (`tests/`), Playwright (`e2e/`)

## Getting Started

```bash
npm install
npm run dev
```

### Environment Variables

For cloud sync and blob storage (optional for local-only use), configure:

- `DATABASE_URL` (or `POSTGRES_URL`) — Neon Postgres connection string
- `BLOB_READ_WRITE_TOKEN` — Vercel Blob token

## Scripts

```bash
npm run dev          # Start local Next.js dev server
npm run build        # Copy PDF worker and build for production
npm run test         # Run Vitest unit tests
npm run e2e          # Run Playwright end-to-end tests
npm run cf:preview   # Build and preview locally on Cloudflare Workers
npm run cf:deploy    # Build and deploy to Cloudflare Workers
```
