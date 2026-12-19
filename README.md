# Event Management App

Organizers create and manage events. Attendees discover events, register and cancel.

> Work in progress. Full setup instructions, the data model and design decisions will be
> added as the project is built.

## Tech stack

- **Frontend:** React + Vite + TypeScript
- **Backend:** Node.js + Express + TypeScript
- **Database:** PostgreSQL (Prisma ORM)
- **Shared validation:** Zod schemas in `packages/shared`
- **Tests:** Vitest + Supertest against a real PostgreSQL database

## Setup

**Requirements:** Node.js 20+ and PostgreSQL 16 (Docker or a local install).

```bash
# 1. Settings (local development values only)
cp .env.example apps/api/.env

# 2. Database: EITHER Docker...
docker compose up -d
#    ...OR a local PostgreSQL with a postgres/postgres user and two databases:
#    event_app and event_app_test

# 3. Install (also generates the Prisma client)
npm install

# 4. Create tables and load demo data
npm run db:setup
```

## Demo accounts

All demo accounts use the password `Password123!` (local demo data only).

| Name         | Email           | Role      |
| ------------ | --------------- | --------- |
| Asha Menon   | asha@demo.test  | Organizer |
| Rahul Nair   | rahul@demo.test | Organizer |
| Priya Das    | priya@demo.test | Attendee  |
| Arjun Pillai | arjun@demo.test | Attendee  |
| Meera Iyer   | meera@demo.test | Attendee  |

The seed also creates a draft, a canceled, a past and a nearly full event (1 place left) so every
state can be demoed.

## Tests

```bash
npm run test
```

Tests run against the separate `event_app_test` database (from `TEST_DATABASE_URL`) and refuse to
run against a database whose name does not contain "test".

## Static checks

| Check       | Command                 |
| ----------- | ----------------------- |
| Formatting  | `npm run format:check`  |
| Lint        | `npm run lint`          |
| Type check  | `npm run typecheck`     |
| Secret scan | `npm run secrets:check` |
| All of them | `npm run check`         |

They also run automatically on every commit (Husky pre-commit), before every push (tests),
and in GitHub Actions CI. See [AGENTS.md](AGENTS.md) for the full list of guardrails.
