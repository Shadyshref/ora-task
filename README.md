# ORA Analytics Backend

This project is a TypeScript backend for a small analytics/reporting system.
It lets users register, records income events, calculates analytics snapshots in
background jobs, caches read-heavy API responses in Redis, and generates PDF
reports from stored analytics snapshots.

The main idea is simple:

1. The API receives a request.
2. PostgreSQL stores the source data.
3. BullMQ puts background work into Redis queues.
4. Workers process those jobs outside the request cycle.
5. Redis also caches read responses so repeated reads avoid unnecessary DB work.

## Tech Stack

| Library | Purpose |
| --- | --- |
| Express | HTTP server and API routing. |
| TypeScript | Type safety for the backend code. |
| Zod | Request body and route parameter validation. |
| Prisma | Database client and schema mapping. |
| PostgreSQL | Main database for users, income events, snapshots, and reports. |
| Redis | Cache storage and BullMQ backend. |
| BullMQ | Job queues and background workers. |
| PDFKit | Generates analytics report PDFs. |
| dotenv | Loads environment variables from `.env`. |
| nodemon + tsx | Development server with TypeScript execution and auto restart. |

## Project Structure

```txt
src/
  app.ts                    Express app and route mounting
  server.ts                 Starts DB, Redis, and HTTP server
  config/
    db.ts                   Prisma/Postgres connection
    env.ts                  Environment variable validation
    redis.ts                Redis connection and BullMQ connection config
  controllers/              Request/response layer
  services/                 Business logic and DB queries
  queues/                   BullMQ queue definitions and job creation
  workers/                  Background job processors
  validator/                Zod validation schemas
  lib/
    redis.ts                JSON cache helpers
prisma/
  schema.prisma             Database models, indexes, and enums
generated/
  reports/                  Generated PDF files
```

## Data Model

### User

Stores registered users.

Important fields:

- `id`
- `email`
- `name`
- `createdAt`

Important indexes:

- unique index on `email`
- index on `createdAt`

### IncomeEvent

Stores income records for users.

Important fields:

- `userId`
- `amount`
- `currency`
- `source`
- `createdAt`

Important indexes:

- `userId`
- `createdAt`
- `(userId, createdAt)`

### AnalyticsSnapshot

Stores precomputed analytics results.

Snapshot types:

- `SUMMARY`
- `HOURLY_REGISTRATIONS`
- `INCOME_TIERS`

Important constraint:

- unique `(type, periodStart, periodEnd)`

This guarantees one snapshot per type and period.

### Report

Stores report requests and PDF generation status.

Status flow:

```txt
PENDING -> PROCESSING -> COMPLETED
                     -> FAILED
```

## Main API Endpoints

### Users

```http
POST /api/users
```

Creates a user and queues an analytics job.

Example body:

```json
{
  "email": "user@example.com",
  "name": "Test User"
}
```

### Income Events

```http
POST /api/income-events
```

Creates an income event for an existing user and queues an analytics job.

Example body:

```json
{
  "userId": "uuid",
  "amount": 250,
  "currency": "EGP",
  "source": "MANUAL"
}
```

### Analytics

```http
GET /api/analytics/hourly-registrations
GET /api/analytics/hourly-registrations/all
GET /api/analytics/summary
GET /api/analytics/income-tiers
```

These endpoints read analytics snapshots. They use Redis cache when possible.

### Reports

```http
POST /api/reports
GET /api/reports/:id
```

`POST /api/reports` creates a report request and queues PDF generation.

Example body:

```json
{
  "periodStart": "2026-06-22T00:00:00.000Z",
  "periodEnd": "2026-06-23T00:00:00.000Z"
}
```

`GET /api/reports/:id` returns report metadata and related analytics snapshots.

## Request Flow: Create User

```txt
POST /api/users
  -> user.controller validates request with Zod
  -> user.service creates User in PostgreSQL
  -> analytics.queue adds USER_REGISTERED job
  -> analytics.worker processes the job
  -> hourly registrations and summary snapshots are refreshed
  -> related Redis cache keys are deleted
```

The user does not wait for analytics recalculation inside the HTTP request.
The expensive work happens in the background worker.

## Request Flow: Create Income Event

```txt
POST /api/income-events
  -> income-event.controller validates request
  -> income-event.service checks that the user exists
  -> creates IncomeEvent in PostgreSQL
  -> analytics.queue adds INCOME_RECORDED job
  -> analytics.worker refreshes summary and income tier snapshots
  -> related Redis cache keys are deleted
```

There is no N+1 query pattern here. The service performs a user lookup, an
income event insert, and one queue job creation.

## Request Flow: Generate Report

```txt
POST /api/reports
  -> report.service creates Report with PENDING status
  -> reports.queue adds REPORT_REQUESTED job
  -> reports.worker sets status to PROCESSING
  -> reports.worker loads required analytics snapshots
  -> PDFKit generates a PDF file
  -> reports.worker sets status to COMPLETED and stores fileKey
```

If required analytics snapshots are missing, the report is marked as `FAILED`.

The report worker deletes the report cache key after each status update so the
API does not return stale status values.

## Queues and Workers

Queues are used to move slow or retryable work out of the request cycle.

This project has two queues:

| Queue | Jobs | Worker |
| --- | --- | --- |
| `analytics` | `USER_REGISTERED`, `INCOME_RECORDED` | `src/workers/analytics.worker.ts` |
| `reports` | `REPORT_REQUESTED` | `src/workers/reports.worker.ts` |

BullMQ stores queue data in Redis using keys like:

```txt
bull:analytics:*
bull:reports:*
```

Each job uses:

- `attempts: 3`
- exponential backoff
- `removeOnComplete: true`
- `removeOnFail: { count: 100 }`

Keeping only the latest failed jobs prevents Redis from growing forever while
still leaving enough failed job history for debugging.

## Redis Cache

Redis is also used as an API response cache.

Example cache keys:

```txt
analytics:latest:summary
analytics:latest:income-tiers
analytics:latest:hourly-registrations
analytics:all:hourly-registrations
report:<reportId>
```

Cache behavior:

```txt
First request  -> MISS -> read PostgreSQL -> SET cache
Second request -> HIT  -> return Redis value
```

Cache invalidation is important. Whenever a worker updates data that may be
cached, it deletes the affected cache key.

Example:

```txt
Report status changes from PENDING to COMPLETED
  -> delete report:<id>
  -> next GET reads fresh data from PostgreSQL
  -> fresh response is cached again
```

## Performance Notes

Current state:

- No obvious N+1 query pattern exists in the current flows.
- Report reads use one query for the report and one query for related snapshots.
- Important read queries use indexes from the Prisma schema.
- Redis cache reduces repeated reads for analytics and reports.

Important future improvement:

- Analytics snapshot refresh currently recalculates the relevant day after each
  user or income event.
- This is fine for small data volumes.
- Under heavier load, consider batching jobs or using incremental counters to
  reduce repeated daily scans.

## Race Condition Notes

The report cache stale-data issue is handled by deleting the report cache key
after every report status update.

For analytics snapshots:

- With one analytics worker, the risk is low.
- With multiple analytics workers, multiple jobs for the same day may refresh
  the same snapshot concurrently.
- The result should still be correct because each refresh recalculates from the
  database, but it can create extra DB load.

For higher throughput, consider per-day job deduplication, batching, or
incremental updates.

## Environment Variables

Required:

```env
DATABASE_URL=postgresql://...
```

Common local Redis setup:

```env
REDIS_ENABLED=true
REDIS_URL=redis://localhost:6380
PORT=4000
NODE_ENV=development
```

The included `docker-compose.yml` exposes Redis on local port `6380`.

## Running Locally

Install dependencies:

```bash
npm install
```

Start Redis:

```bash
docker compose up -d
```

Run database migrations:

```bash
npm run db:migrate
```

Generate Prisma client:

```bash
npm run db:generate
```

Start the API and both workers:

```bash
npm run dev:all
```

Build the project:

```bash
npm run build
```

## Useful Commands

Check Redis keys:

```bash
node --env-file=.env --input-type=module -e "import {createClient} from 'redis'; const c=createClient({url:process.env.REDIS_URL}); await c.connect(); console.log(await c.keys('*')); await c.quit();"
```

Open Prisma Studio:

```bash
npm run db:studio
```

Run only the API:

```bash
npm run dev
```

Run only the analytics worker:

```bash
npm run analytics-worker:dev
```

Run only the report worker:

```bash
npm run report-worker:dev
```

## Interview-Style Explanation

This backend receives user and income requests through Express controllers.
Zod validates the inputs. Prisma writes the data to PostgreSQL. Instead of
recalculating analytics inside the HTTP request, the services enqueue jobs in
BullMQ. BullMQ uses Redis to store jobs. Separate workers process those jobs,
update analytics snapshots, and generate PDF reports. Redis is also used as a
short-lived cache for analytics and report reads. Whenever a worker changes data
that may be cached, it deletes the relevant cache key to avoid stale responses.
