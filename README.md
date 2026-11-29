# Sweety — Blood Glucose Tracker

Sweety is a small web app where a person with diabetes records up to **four blood glucose readings a day** (morning fasting, after breakfast, after lunch, after dinner) and views **daily, month-to-date and previous-month reports**.

**Stack:** React (Vite) · Node.js + Express · PostgreSQL · JWT auth with bcrypt-hashed passwords · Jest + Supertest · Vitest + React Testing Library · Recharts

## Screenshots and demo

> Add your screenshots to `docs/screenshots/` and your 2–3 minute recording link here before submitting.

| Log in | Dashboard | Validation error |
| --- | --- | --- |
| `docs/screenshots/login.png` | `docs/screenshots/dashboard.png` | `docs/screenshots/lastmonth.png` |  
| `docs/screenshots/monthly_chart.png` |  | `docs/screenshots/test_results.png`  |

Demo recording: https://drive.google.com/file/d/14dMMKvWVVyYjyEPj23ljOWyOvyJZryXU/view?usp=sharing

## Features

**Required**

- Sign up and log in. Passwords are hashed with bcrypt and never stored in plain text. Every query is scoped to the logged-in user, so people only ever see their own readings.
- Add, view, edit and delete readings (date, time slot, value in mg/dl).
- Validation with clear messages in the UI (also enforced on the server and by database constraints):

  | Rule | Message |
  | --- | --- |
  | Value is required | `Please enter a glucose value.` |
  | Whole number from 40 to 600 | `Value must be between 40 and 600 mg/dl.` |
  | One reading per slot per day | `You already have an After lunch reading for this date.` |
  | Maximum 4 readings per day | `You can add only 4 readings per day.` |
  | Date not in the future | `Date cannot be in the future.` |

- Reports with highest, lowest, average (1 decimal) and number of readings, plus a friendly empty state:

  | Report | Range | Example (selected date 15 Oct 2026) |
  | --- | --- | --- |
  | Daily | the selected date (also lists each reading with its slot) | 15 Oct 2026 |
  | Month to date | 1st of the month to the selected date | 1 Oct – 15 Oct 2026 |
  | Last month | the whole previous month | 1 Sep – 30 Sep 2026 |

**Bonus tasks completed**

- Pagination on `GET /api/readings` (`?page=1&limit=20`)
- Charts: line chart of the month's readings, one line per time slot (Recharts)
- Docker: `docker-compose.yml` starts PostgreSQL, the API and the web app
- Frontend tests with React Testing Library for the reading form

Not attempted: Redis caching, BullMQ background job, doctor role.

## Project structure

```
sweety/
├── server/                 Express API
│   ├── db/schema.sql       tables, constraints, index
│   ├── scripts/            init-db.js, seed.js
│   ├── src/                app, config, db, routes, middleware, validators, utils
│   └── tests/              Jest + Supertest (unit and API tests)
├── client/                 React app (Vite)
│   └── src/                pages, components, api layer, utils, tests
├── docker-compose.yml
├── .env.example
└── README.md
```

## Installation

**Prerequisites:** Node.js 20+ and PostgreSQL 14+ (or Docker, see below).

```bash
# 1. Install dependencies for both apps
npm run install:all

# 2. Create your environment file and edit the values
cp .env.example .env
#    - set JWT_SECRET to a long random string:
#      node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
#    - adjust DATABASE_URL / TEST_DATABASE_URL if your PostgreSQL user or password differ
```

## Database setup

Create two empty databases (one for the app, one for the tests), then create the tables and load demo data:

```bash
createdb sweety
createdb sweety_test
# (or, in psql:  CREATE DATABASE sweety;  CREATE DATABASE sweety_test; )

npm run db:init      # creates the tables in the "sweety" database (safe to re-run)
npm run seed         # creates the demo user with about 75 days of sample readings
```

The seed script can be re-run at any time; it resets the demo user's readings.

**Demo login:** `demo@sweety.app` / `Demo@1234`

## Run the app

Use two terminals from the project root:

```bash
npm run server       # API on http://localhost:5000
npm run client       # web app on http://localhost:5173  (Vite proxies /api to the API)
```

Open http://localhost:5173 and log in with the demo account, or create your own.

## Run the tests

```bash
npm test                         # server tests, then client tests

npm test --prefix server         # Jest + Supertest (uses TEST_DATABASE_URL; tables are wiped between tests)
npm test --prefix client         # Vitest + React Testing Library
```

What is covered:

- **Server unit tests:** report date ranges (including January, February and leap years), date helpers, every validation rule.
- **Server API tests:** register/login, password stored as a bcrypt hash, protected routes, the five reading rules, edit and delete, a concurrency test (parallel duplicate requests create only one reading), data isolation between users, report numbers and rounding, empty periods.
- **Client tests:** validation messages in the reading form, server error display, submitted payload, live status chip.

## Run everything with Docker (optional)

```bash
cp .env.example .env            # set JWT_SECRET
docker compose up --build       # PostgreSQL + API + web app
docker compose exec server npm run seed    # optional demo data
```

Open http://localhost:8080. The API creates its tables on start-up. If you already run PostgreSQL on port 5432, set `POSTGRES_PORT` in `.env`.

To use only the database from Docker while developing locally: `docker compose up db`, and point `DATABASE_URL` / `TEST_DATABASE_URL` at it (create the `sweety_test` database in it first).

## API reference

All routes except register, login, health and meta need `Authorization: Bearer <token>`. Errors look like `{ "error": "message" }`.

| Method | Route | Description |
| --- | --- | --- |
| POST | `/api/auth/register` | `{ name, email, password }` → `201 { token, user }` |
| POST | `/api/auth/login` | `{ email, password }` → `{ token, user }` |
| GET | `/api/auth/me` | current user |
| GET | `/api/readings` | query: `date`, or `from` + `to`, `page` (1), `limit` (20, max 200), `order` (`asc`/`desc`) → `{ data, pagination }` |
| POST | `/api/readings` | `{ value, date, slot }` → `201 { reading }` |
| PUT | `/api/readings/:id` | `{ value, date, slot }` → `{ reading }` |
| DELETE | `/api/readings/:id` | `204` |
| GET | `/api/reports/daily?date=YYYY-MM-DD` | stats + readings with slots |
| GET | `/api/reports/month-to-date?date=` | stats for 1st of month → date |
| GET | `/api/reports/monthly?date=` | stats for the whole previous month |
| GET | `/api/meta` | today's date, slots and value limits (used by the UI) |
| GET | `/api/health` | health check |

`slot` is one of `MORNING_FASTING`, `AFTER_BREAKFAST`, `AFTER_LUNCH`, `AFTER_DINNER`. `date` defaults to today on report routes.

A report response looks like:

```json
{
  "type": "monthly",
  "selectedDate": "2026-10-15",
  "range": { "from": "2026-09-01", "to": "2026-09-30" },
  "rangeLabel": "1 Sep – 30 Sep 2026",
  "stats": { "highest": 247, "lowest": 62, "average": 151.2, "count": 111 }
}
```

When there are no readings, `count` is `0` and the other stats are `null`.

## Design decisions

- **Rules are enforced in three layers:** the UI gives instant feedback, the API is the source of truth with friendly messages, and the database has `CHECK` and `UNIQUE` constraints as a last line of defence.
- **Safe under concurrency:** saving a reading runs in a transaction with a per-user, per-day advisory lock, so two simultaneous requests cannot break the "one per slot" or "max 4" rules.
- **Dates are plain `YYYY-MM-DD` strings** end to end (PostgreSQL `DATE`, no timestamps), and all date maths is done in UTC. This avoids the classic off-by-one-day timezone bugs.
- **One SQL query** computes highest, lowest, average and count for all three reports; only the date range differs.
- **Everything is scoped by `user_id`** in SQL. Another user's reading returns `404`, not `403`, so ids cannot be probed.

## Notes

### Assumptions

1. **"Today" and the future-date rule** use the timezone in `APP_TIMEZONE` (default `Asia/Kolkata`). A single server-wide timezone keeps the rule simple; the UI reads "today" from the server so both always agree.
2. **"Monthly" means the whole calendar month before the selected date's month.** For 15 Oct 2026 that is 1–30 Sep; for January it is the previous December.
3. **Max 4 per day is checked before the duplicate-slot rule.** With only four slots and one reading per slot, a fifth reading would always be a duplicate, so checking in this order is what lets the "4 per day" message ever appear.
4. **Editing** can change the value, slot and date. All rules are re-applied, ignoring the reading being edited.
5. **Reports for future dates** are rejected with the same "Date cannot be in the future." message.
6. **Value must be a whole number** (`100.5` is rejected). Numeric strings like `"120"` are accepted by the API.
7. **bcrypt:** the `bcryptjs` package is used (a pure JavaScript implementation of the same bcrypt algorithm, cost factor 10) so installation never needs a native compiler. Passwords are limited to 72 characters, which is bcrypt's own limit.
8. **Colour coding** (below 70 low, above 180 high) uses general guidance values and is purely visual. Every status is also shown as text. The app is a logbook, not medical advice.
9. The JWT is kept in `localStorage` for simplicity.

### What I would improve with more time

- Store the session in an `httpOnly` cookie with refresh tokens instead of `localStorage`; add password reset and email verification.
- A per-user timezone instead of one server-wide timezone.
- A migration tool (for example `node-pg-migrate`) instead of a single `schema.sql`.
- End-to-end browser tests (Playwright) and a CI pipeline that runs both test suites.
- The remaining bonus tasks: Redis caching of reports, a BullMQ reminder job, and a doctor role.
- Optional notes per reading, CSV/PDF export, mmol/L units and personal target ranges.
