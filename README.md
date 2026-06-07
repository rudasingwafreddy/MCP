# Limited-Stock Product Drop

A full-stack TypeScript implementation of a limited-stock product drop system. It prevents overselling with transactional stock updates, expires reservations automatically, and includes observability, validation, rate limiting, tests, and a React drop page.

## Stack

- Backend: Node.js, Express, TypeScript, Prisma, SQLite for local development
- Frontend: React, TypeScript, Vite
- Validation: Zod
- Tests: Vitest, Supertest, Testing Library

## Run Locally

```bash
npm install
copy .env.example apps\api\.env
copy .env.example apps\web\.env
npm run prisma:generate
npm run db:push
npm run db:seed
npm run dev:api
```

In another terminal:

```bash
npm run dev:web
```

Open `http://localhost:5173`.

## API

- `GET /health` returns service and database health.
- `GET /metrics` returns simple JSON metrics.
- `GET /products?page=1&pageSize=10&search=sneaker&sortBy=createdAt&sortOrder=desc` supports pagination, filtering, and sorting.
- `GET /products/:id` returns a single product.
- `POST /reserve` accepts `{ "productId": "...", "quantity": 1 }`.
- `POST /checkout` accepts `{ "reservationId": "..." }`.
- `GET /reservations/:id` returns reservation status.

Requests can identify a user with `Authorization: Bearer <jwt>` when `JWT_SECRET` is configured, or `x-user-id` during local/demo use. The API falls back to a demo user in development so the frontend works out of the box.

## How Race Conditions Are Handled

Reservation uses a Prisma transaction and a conditional stock decrement:

```ts
await tx.product.updateMany({
  where: { id: productId, stock: { gte: quantity } },
  data: { stock: { decrement: quantity } }
});
```

Only one transaction can successfully decrement the same final units. If stock is no longer available, `count` is `0` and the request returns `409 Conflict`. Stock is never computed only in application memory, so concurrent requests cannot drive it negative.

Checkout also runs in a transaction. It validates that the reservation exists, belongs to the user, is still pending, and has not expired before creating the order and marking the reservation completed.

## Schema Decisions

- `Product.stock` stores currently available units. Pending reservations already subtract from it.
- `Reservation.status` tracks `PENDING`, `COMPLETED`, `EXPIRED`, and `CANCELLED`.
- `Reservation.expiresAt` is indexed because the sweeper queries pending expired rows frequently.
- `Order` references the completed reservation for traceability.
- `InventoryLog` records stock deltas and audit events such as reserve, checkout, and expiration.

## Expiration Flow

An internal scheduler runs every `EXPIRY_SWEEP_INTERVAL_MS` and calls the reservation expiry service. Expired pending reservations are marked `EXPIRED`, stock is restored in the same transaction, and an audit log is written.

On Render or another hosted platform, replace or complement the internal scheduler with a cron trigger hitting a protected endpoint or running the same expiry command. If the site has downtime, reservations that expire during downtime will be processed when the service starts again; prolonged downtime can disqualify an implementation that relies only on an in-process timer.

## Trade-Offs

- SQLite is used to keep local setup simple. The service code avoids SQLite-specific behavior and can move to PostgreSQL by changing `DATABASE_URL` and Prisma provider.
- The internal scheduler is easy to operate but not ideal for horizontally scaled deployments because each instance may run the sweep. In production, use one external cron job, a queue worker, or a database advisory lock.
- The demo user fallback is useful for reviewers. Production should require JWT authentication.

## What Would Break at 10k Concurrent Users

- SQLite write serialization would become a bottleneck.
- In-process metrics would be per-instance and reset on deploy.
- Rate limiting in memory would not work consistently across many instances.
- The internal scheduler could run on multiple instances unless coordinated.
- API polling every 5 seconds from many clients would create unnecessary read load.

## How I Would Scale It

- Use PostgreSQL with a managed pooler and Prisma connection limits.
- Keep the conditional stock update inside a transaction.
- Move rate limits, idempotency keys, and hot reservation locks to Redis.
- Replace polling with SSE/WebSockets or a cache-backed stock endpoint.
- Run expiration as a single worker or distributed job with locking.
- Export structured logs and metrics to a hosted observability stack.

## Architecture

```text
React Drop Page
  | polls product + posts reservation/checkout
  v
Express API
  | validation, auth/user resolution, rate limits, logging, errors
  v
Reservation Service
  | Prisma transaction: conditional stock decrement, checkout, expiry
  v
Database
  | Product, Reservation, Order, User, InventoryLog

Background Scheduler
  | every interval
  v
Expire pending reservations and restore stock transactionally
```

## Tests

```bash
npm test
```

Backend tests cover reservation success, duplicate prevention, expiration stock restore, and concurrent reservation simulation. Frontend tests cover countdown behavior and API error handling.

Note: `apps/api/prisma/schema.prisma` is the source of truth. The local `db:push` script uses `prisma/initDb.ts` to initialize SQLite because Prisma's schema engine can be brittle on some Windows + OneDrive setups. For PostgreSQL production deployments, use Prisma migrations generated from the schema.

## Deliverables

- GitHub link: add your repository URL here.
- Hosted Pxxl link: add your deployed `https://pxxl.app/` project URL here.
- Loom: record a 5-8 minute walkthrough covering the architecture, transaction strategy, expiration flow, tests, and scaling trade-offs.
