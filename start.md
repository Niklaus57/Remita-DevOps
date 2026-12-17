# Start here

The software has two parts. Run both, then link them.

| Part | Folder | Address |
|---|---|---|
| Front end (what you see in the browser) | project root | http://localhost:8443 |
| Back end (the database and API) | `backend/` | http://localhost:3001 |

The front end also works alone with demo data. The back end is needed to save scans, verifications and issued receipts in the database.

For a one-command local run of the entire stack, including the static frontend, API, PostgreSQL and Redis, use `docker compose -f docker-compose.fullstack.yml up --build` from the project root. Open http://localhost:8080. Add `--profile monitoring` to include Prometheus and Grafana. The steps below run the frontend in Next.js development mode while Docker runs the local database services and API.

## 1. Install these first

| Tool | Version | Used for |
|---|---|---|
| mise | current | Install the pinned Node.js and pnpm versions below |
| Node.js | 26 (pinned in `.mise.toml` and `.nvmrc`) | Front end and back end |
| pnpm | 10.34.3 (pinned in `.mise.toml` and `package.json`) | Front end |
| Docker Desktop | any recent | Back end, PostgreSQL and Redis |
| Chrome or Edge | recent | Camera scanning (works on `localhost` only, or HTTPS) |

Install the pinned Node and pnpm versions with [mise](https://mise.jdx.dev/): run `mise install` from the project root, then open a terminal configured for mise. Confirm `node --version` reports `v26.x` and `pnpm --version` reports `10.34.3` before installing packages.

## 2. Run the back end

```bash
cd backend
docker compose up --build
```

Wait a few minutes the first time. When it is ready, open http://localhost:3001/health. It should show `"status":"ok"`.

## 3. Link the front end to the back end

**File to edit: `.env.local`** in the project root (not inside `backend/`). Create it by copying the example:

```bash
cp .env.example .env.local
```

It must contain this one line:

```
NEXT_PUBLIC_API_URL=http://localhost:3001
```

- Change the address only if the back end runs somewhere else.
- Delete the line to run the front end on demo data only.

## 4. Run the front end

In a second terminal, in the project root:

```bash
pnpm install
pnpm dev
```

Open http://localhost:8443. Restart `pnpm dev` after any change to `.env.local`.

For the production static export, run `pnpm build` and then `pnpm start`. The static server listens on `PORT` or port 3000.

The bottom of the sidebar shows "Backend connected" (green) once you sign in and the link works.

After both services are running, verify the frontend and database-backed API health with:

```bash
pnpm check:stack
```

This read-only check requests the frontend and `GET /health` from the configured backend. It exits with an error if either service is unreachable or unhealthy.

## 5. Sign in and test

Usernames and passwords are in `account.md`. Quick start:

- Operator: username `kolade.rotimi` / `Rv@Kolade#2025!`
- Super Admin: username `babajide.afolabi` / `Rv@Babajide#2025!`

Try this as the Operator, on the **Scan & verify** page:

1. Scan with the external scanner, use the camera, or type an RRR. Sample RRRs: `310007781234`, `310007785521`, `280280277080`.
2. The receipt opens in the software exactly as the Remita portal prints it. With the back end linked, the official Remita receipt PDF (the one behind "Print receipt" on the portal) is shown right there. Without the back end, the software shows the same receipt laid out the Remita way, plus a link to the official PDF. The "Remita portal page" tab shows the live remita.net page. Only RRRs that really exist on Remita return an official PDF; the other sample RRRs are demo data (try `280280277080`, which is a real Remita receipt).
3. Press **Generate receipt** to give the payer a university receipt (print or save as PDF).
4. Open **Check a receipt** from the landing page and enter the receipt number to confirm it.

Check the database saved the scan and who made it:

```bash
cd backend
docker compose exec postgres psql -U remita -d remita_verification \
  -c 'SELECT s.scanned_at, s.source, s.rrr, u.username AS scanned_by FROM scans s JOIN users u ON u.id = s.scanned_by ORDER BY s.scanned_at DESC LIMIT 10;'
```

Accounts added in Settings → Users get a temporary password. The first time that person signs in, the software asks them to set their own password before anything else opens. The six accounts in `account.md` are not forced to change theirs.

## 6. What to edit, and where

| To change | Edit this file | What to do |
|---|---|---|
| Back end address (the link) | `.env.local` | Set `NEXT_PUBLIC_API_URL` |
| Allowed front end addresses (if the browser shows a CORS error) | `backend/docker-compose.yml` | Add the address to `WEB_ORIGIN`, then restart the back end |
| Back end database login, secret, ports | `backend/docker-compose.yml` | Edit the `environment` and `ports` lines of the `postgres` and `api` services |
| Official receipt PDF shown in the software | `backend/src/verification/remita/` | Served by `GET /remita/receipt/:rrr` (needs internet access to remita.net from the back end, no keys) |
| Real Remita lookup | `backend/.env.example` copied to `backend/.env` | Fill in `REMITA_MERCHANT_ID`, `REMITA_API_KEY` and `REMITA_WEBHOOK_SECRET` (only needed when running the API without Docker; for Docker, add them to the `api` service `environment` in `backend/docker-compose.yml`) |
| Users, names, passwords at first start | `backend/prisma/seed.ts` | Edit the `users` list (first name, last name, username, email, role, password; keep `account.md` and the front end's `src/lib/engine.ts` in step) |
| Sample payments and RRRs in the database | `backend/prisma/seed.ts` | Edit the `payments` list |
| Database tables | `backend/prisma/schema.prisma` | Edit, then restart the back end |
| Back end behaviour (login, scans, receipts) | `backend/src/<module>/` | `auth`, `scans`, `verification`, `receipts`, `users`, `webhooks` |
| What each role can open | `src/lib/engine.ts` | Edit `ROLE_DEFAULTS` |
| Pages and screens | `src/views/` and `src/app/` | One file per screen |
| Colours | `src/app/globals.css` | Edit the `--color-*` values under `@theme` |
| Receipt layout (Remita copy) | `src/components/ReceiptDocument.tsx` | |
| University receipt layout | `src/components/IssuedReceiptDocument.tsx` | |

After changing seed data or the schema (for example the new `username` column), reset the database: `docker compose down -v` then `docker compose up --build` in `backend/`.

## 7. If something does not work

| Problem | Fix |
|---|---|
| Red dot "Backend unreachable" | The back end is not running, or `NEXT_PUBLIC_API_URL` is wrong. Open http://localhost:3001/health, then restart `pnpm dev`. |
| "Invalid username or password" | Use the exact password in `account.md`. Passwords changed inside the app are not sent to the back end. |
| CORS error in the browser console | See the `WEB_ORIGIN` row in section 6. |
| Camera does not start | Allow camera access in the browser and use `http://localhost`. Close other apps using the camera. |
| Port 3001, 5432 or 6379 already in use | Stop the other program, or change the port in `backend/docker-compose.yml`. |

## 8. Known limits

- Sign-in, scans, verifications and issued receipts are saved in the database. User administration, roles and permissions, and password changes stay in the front end only.
- The public "Check a receipt" page only recognises receipts issued in the same browser.
- The Kubernetes files, the full Docker file (`docker-compose.fullstack.yml`) and the GitHub Actions pipeline are provided but were not run.
