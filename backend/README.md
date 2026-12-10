# Backend (standalone)

NestJS + Prisma + PostgreSQL + Redis + BullMQ. Receipt copies are stored in PostgreSQL; Redis is used by the Remita webhook worker.

```bash
docker compose up --build   # PostgreSQL, Redis and the API on http://localhost:3001
```

See `../start.md` for linking it to the front end and for the test walk-through.

| Endpoint | Purpose |
|---|---|
| `POST /auth/login`, `/auth/refresh`, `/auth/logout`, `GET /auth/session`, `POST /auth/change-password` | JWT authentication |
| `POST /verify`, `GET /verify/history` | RRR verification (stored in `verification_requests`) |
| `POST /remita/capture` | Archives scanned `receipt.remita.net/rrr/view/...` responses in PostgreSQL `receipt_copies` |
| `GET /remita/copies` | Lists archived Remita receipt metadata for report collation |
| `GET /remita/receipt/:rrr` | Retrieves and archives the official Remita PDF |
| `POST /scans`, `GET /scans` | Every scanned code and who scanned it |
| `POST /receipts`, `GET /receipts/:serial` | Issue a university receipt; public check |
| `GET /users`, `PATCH /users/:id/details`, `PATCH /users/:id/access` | Super Admin only |
| `POST /webhooks/remita/payment`, `/refund` | Remita events (queued with BullMQ) |
| `GET /health`, `GET /metrics` | Health check and Prometheus metrics |

Configuration is in `.env.example`. Roles: SUPER_ADMIN, ADMIN, SUPERVISOR, AUDITOR, OPERATOR.
