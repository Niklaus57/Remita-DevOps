# Remita Verify

Next.js 16 (App Router, static export, Turbopack) + React 19 + TypeScript + Tailwind CSS v4 project.

## Development Server

A Next.js development server is **already running** on `$PORT` (default 8443). Do not start another one. Changes reload automatically.

## Project Structure

- `src/app/` - routes: `/` (landing), `/login`, `/check`, and the signed-in group `(app)`: `/dashboard`, `/scan`, `/reports`, `/access`, `/settings`
- `src/app/layout.tsx` - root layout, fonts (`next/font/google`), metadata and providers
- `src/app/globals.css` - Tailwind CSS v4 import and theme tokens
- `src/views/` - page screens (client components). Do not rename to `pages`: Next.js treats `src/pages` as the Pages Router
- `src/components/` - shared components; `src/components/ui/` holds shadcn/ui components
- `src/lib/engine.ts` - Redux Toolkit store and the app's logic and demo data; `src/lib/api.ts` - link to the backend
- `backend/` - standalone NestJS + Prisma API (see `start.md`)
- `package.json` scripts run `next dev --turbopack` and `next build --turbopack`
- `next.config.mjs` - `output: 'export'`, build output goes to `out/`; the dev server uses `.next-dev` so a production build cannot break it

## Notes

- Pages are client components because state lives in the browser; `Providers` renders children after mount.
- `NEXT_PUBLIC_API_URL` links the front end to the backend.
- The `build` script sets `NODE_ENV=production`, because the sandbox environment sets a non-standard value.
- Tailwind emits utilities in `@layer utilities`; put global element styles inside `@layer base` in `globals.css`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
