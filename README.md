# EventHub: Event Management App

Organizers create, edit and cancel events and see who registered. Attendees browse published
events, register and cancel. Roles, ownership and capacity are enforced by the backend and the
database, and the race for the last place is tested.

**Demo video:** [Watch the walkthrough on Google Drive](https://drive.google.com/file/d/1b5t0J0iooOlKeH0dLofvkWyYTTrVZ1po/view?usp=sharing)

- [Tech stack](#tech-stack)
- [Setup](#setup)
- [Environment variables](#environment-variables)
- [Demo accounts](#demo-accounts)
- [Running tests](#running-tests)
- [Static checks and guardrails](#static-checks-and-guardrails)
- [Data model](#data-model)
- [How the key rules are enforced](#how-the-key-rules-are-enforced)
- [Verifying the last-place race yourself](#verifying-the-last-place-race-yourself)
- [Key decisions](#key-decisions)
- [Assumptions](#assumptions)
- [Trade-offs and shortcuts](#trade-offs-and-shortcuts)
- [What is complete, what is not](#what-is-complete-what-is-not)
- [AI usage](#ai-usage)
- [Project structure](#project-structure)

## Tech stack

| Layer    | Choice                                                                             |
| -------- | ---------------------------------------------------------------------------------- |
| Frontend | React 19, Vite, TypeScript, Mantine 9, TanStack Query 5, React Router, Luxon       |
| Backend  | Node.js 22, Express 5, TypeScript, Zod 4                                           |
| Database | PostgreSQL 16 with Prisma 7                                                        |
| Shared   | `packages/shared`: Zod schemas, types and error codes used by API **and** web      |
| Tests    | Vitest + Supertest against a real PostgreSQL test database; Vitest for web helpers |
| Tooling  | npm workspaces, ESLint, Prettier, secretlint, Husky + lint-staged, GitHub Actions  |

## Setup

**Requirements:** Node.js 20+ (22 recommended, see `.nvmrc`) and PostgreSQL 16, either with
Docker or installed locally.

```bash
# 1. Settings (local development values only; edit JWT_SECRET)
cp .env.example apps/api/.env

# 2. Database: EITHER Docker (creates event_app and event_app_test)...
docker compose up -d
#    ...OR a local PostgreSQL with a postgres/postgres user and two empty databases:
#    event_app and event_app_test

# 3. Install dependencies (also generates the Prisma client)
npm install

# 4. Create the tables and load demo data
npm run db:setup

# 5. Start the API (http://localhost:4000) and the web app (http://localhost:5173)
npm run dev
```

Open http://localhost:5173. The Vite dev server forwards `/api` to the API, so the login cookie
stays same-origin.

## Environment variables

All live in `apps/api/.env` (copied from [`.env.example`](.env.example)). They are validated
at startup by `apps/api/src/config/env.ts`, so a missing or weak value fails immediately with a
clear message.

| Variable            | Required  | Example / default                                              | Purpose                                                   |
| ------------------- | --------- | -------------------------------------------------------------- | --------------------------------------------------------- |
| `DATABASE_URL`      | yes       | `postgresql://postgres:postgres@localhost:5432/event_app`      | Development database                                      |
| `TEST_DATABASE_URL` | for tests | `postgresql://postgres:postgres@localhost:5432/event_app_test` | Test database; name must contain "test"                   |
| `JWT_SECRET`        | yes       | at least 16 characters                                         | Signs login tokens                                        |
| `PORT`              | no        | `4000`                                                         | API port                                                  |
| `WEB_ORIGIN`        | no        | `http://localhost:5173`                                        | Allowed CORS origin                                       |
| `NODE_ENV`          | no        | `development`                                                  | `production` makes the cookie `Secure` and blocks seeding |

Generate a secret with
`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

## Demo accounts

All demo accounts use the password `Password123!` (local demo data only). The login page also
lists them; clicking one fills in the form.

| Name         | Email           | Role      |
| ------------ | --------------- | --------- |
| Asha Menon   | asha@demo.test  | Organizer |
| Rahul Nair   | rahul@demo.test | Organizer |
| Priya Das    | priya@demo.test | Attendee  |
| Arjun Pillai | arjun@demo.test | Attendee  |
| Meera Iyer   | meera@demo.test | Attendee  |

The seed creates 7 events so every state can be seen: open events in three time zones
(Kochi, London, New York), a nearly full event (TypeScript Workshop, 1 of 3 places left), a
draft, a canceled event and a past one. Reset the demo data at any time with `npm run db:seed`.
New accounts can also be created on the sign-up page.

## Running tests

```bash
npm run test          # API (73 tests) + web (10 tests)
```

- **API tests** (`apps/api/test`) run the real Express app against the separate
  `event_app_test` database. Migrations are applied automatically, every test starts from empty
  tables, and the setup refuses to run against a database whose name does not contain "test".
- **Web tests** (`apps/web/src/**/*.test.ts`) cover date and time-zone conversion and error
  messages.

| File                       | What it proves                                                                                     |
| -------------------------- | -------------------------------------------------------------------------------------------------- |
| `route-protection.test.ts` | Walks every registered route; anything not on the public list must return 401                      |
| `auth.test.ts`             | Sign-up, login, logout, `/me`, no difference between "wrong password" and "unknown email"          |
| `events.test.ts`           | Public list and detail: drafts hidden, past and canceled handled, search and paging                |
| `organizer.test.ts`        | Create, edit, cancel, attendee list; other organizers get 404; validation                          |
| `registrations.test.ts`    | Register, full, already registered, started, canceled event, cancel and re-register                |
| `concurrency.test.ts`      | 20 people for 1 place, 30 for 5, one person sending 10 requests, capacity cut racing registrations |
| `db-rules.test.ts`         | Database constraints hold even if application code is bypassed; UTC storage                        |

## Static checks and guardrails

| Check                      | Command                 |
| -------------------------- | ----------------------- |
| Formatting (Prettier)      | `npm run format:check`  |
| Lint (ESLint)              | `npm run lint`          |
| Type check (every package) | `npm run typecheck`     |
| Secret scan (secretlint)   | `npm run secrets:check` |
| Tests                      | `npm run test`          |
| Everything CI runs         | `npm run check`         |

`npm run format` and `npm run lint:fix` fix most formatting and lint problems automatically.

These run without anyone remembering to:

| When                  | What runs                                                                                                 | Where                      |
| --------------------- | --------------------------------------------------------------------------------------------------------- | -------------------------- |
| Every commit          | Blocks staged `.env` files; Prettier, ESLint and secretlint on staged files; type check                   | `.husky/pre-commit`        |
| Every push            | All tests                                                                                                 | `.husky/pre-push`          |
| Every push / PR       | Format, lint, type check, secret scan, tests with PostgreSQL, web build                                   | `.github/workflows/ci.yml` |
| Every AI agent action | Blocks `--no-verify`, force push, `rm -rf`, reading or editing `.env`, editing committed migrations or CI | `.claude/hooks/guard.js`   |

ESLint also bans `any` and Prisma's unsafe raw-SQL functions (`$queryRawUnsafe`,
`$executeRawUnsafe`), so raw SQL is always parameterised.

## Data model

```
users                     events                          registrations
───────────────           ─────────────────────           ─────────────────────
id (uuid, PK)        ┌──< organizer_id (FK users)         id (uuid, PK)
name                 │    id (uuid, PK)  >───────────────< event_id (FK events)
email (unique)       │    title, description              user_id (FK users)  >──┐
password_hash        │    starts_at, ends_at (timestamptz, UTC)                   │
role: ORGANIZER |    │    timezone (IANA, e.g. Asia/Kolkata) status: ACTIVE |     │
      ATTENDEE       │    venue                                  CANCELED         │
created_at           │    capacity                        created_at, canceled_at │
                     │    status: DRAFT | PUBLISHED | CANCELED                    │
users.id ────────────┴──────────────────────────────────────────────────────────┘
```

Rules enforced **by the database**, not only by code:

| Rule                                           | How                                                                                                                                           |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| One active registration per attendee per event | Partial unique index on `(event_id, user_id) WHERE status = 'ACTIVE'`. Canceled rows don't count, so re-registering works and history is kept |
| Capacity is positive                           | `CHECK (capacity > 0)`                                                                                                                        |
| An event ends after it starts                  | `CHECK (ends_at IS NULL OR ends_at > starts_at)`                                                                                              |
| Unique emails                                  | Unique index on `users.email` (emails are lower-cased before saving)                                                                          |

Registrations are never deleted: canceling sets `status = CANCELED` and `canceled_at`, so
organizers can see who canceled. "Registered" and "places left" are always counted from active
registrations rather than stored in a counter that could drift.

Times are stored in UTC (`timestamptz`) together with the event's IANA time zone. The organizer
enters local wall-clock time plus a zone; the API converts it with Luxon. Every page shows the
time in the event's zone, and adds the viewer's own time when it is different.

## How the key rules are enforced

### Capacity, including the race for the last place

Registration runs in one database transaction (`registrations.service.ts`):

1. `SELECT … FROM events WHERE id = $1 FOR UPDATE` locks that event's row. Any other
   registration for the same event now waits here until this transaction finishes.
2. With the lock held: check the event is published, not canceled and not started; check the
   attendee has no active registration; count active registrations and compare with capacity.
3. Insert the registration and commit, which releases the lock.

Without the lock, two requests can both count "49 of 50", both insert, and the event ends up
with 51. With it, the second request counts after the first has committed, sees 50 of 50 and
gets `409 EVENT_FULL`. Only registrations for the **same** event wait for each other.

Editing capacity takes the same lock, so an organizer cannot lower capacity below the active
registrations while people are registering at that moment (`409 CAPACITY_BELOW_REGISTRATIONS`).
The partial unique index is a second safety net: if one attendee double-clicks, the database
itself rejects the duplicate.

### Access control

- **Authentication:** a signed JWT in an `httpOnly`, `SameSite=Lax` cookie (JavaScript cannot
  read it). Passwords are hashed with bcrypt.
- **Roles:** every non-public route has `authenticate`, and `requireRole('ORGANIZER')` or
  `requireRole('ATTENDEE')`. A wrong role gets `403`.
- **Ownership:** organizer queries always include the owner, e.g.
  `where: { id: eventId, organizerId: user.id }`. Another organizer's event returns **404**,
  not 403, so the API does not reveal that it exists. Attendees can only see and cancel their
  own registrations.
- **Nothing is missed by accident:** `route-protection.test.ts` walks the route table and fails
  if any route outside an explicit public list answers without a login.
- The frontend hides pages by role, but that is only for convenience. All checks are repeated
  on the server.

### Errors

Every error has the same shape: `{ "error": { "code", "message", "fields?" } }` with 400
(validation, with per-field messages), 401, 403, 404 and 409 (business rule, e.g.
`EVENT_FULL`). The frontend picks the message by `code` and shows field errors under the
matching form input.

## Verifying the last-place race yourself

**Automated:** `npm run test` includes `concurrency.test.ts`, which fires 20 simultaneous
registrations at an event with 1 place and asserts exactly one succeeds.

**Against the running app:** with `npm run dev` running, in another terminal:

```bash
npm run demo:race --workspace @event-app/api            # 20 people, 1 place
npm run demo:race --workspace @event-app/api -- 30 3    # 30 people, 3 places
```

The script logs in as the demo organizer, creates an event, signs up the racers and fires all
registrations at the same moment over HTTP. Output for 30 people and 3 places:

```
201 registered   3
409 EVENT_FULL  27
{ capacity: 3, registeredCount: 3, placesLeft: 0 }
Capacity respected.
```

**Proving the lock matters:** remove `FOR UPDATE` from the query in `register()` in
`apps/api/src/services/registrations.service.ts` and run the concurrency tests again. They
fail, with several people getting the single place. Put it back afterwards.

## Key decisions

| Decision                                  | Why                                                                                                                                                                                                        |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PostgreSQL rather than MongoDB            | The data is relational (users, events, registrations) and the hard rules need transactions, row locks, partial unique indexes and CHECK constraints                                                        |
| Row lock (`FOR UPDATE`) for capacity      | Simple, correct under concurrency, and only serialises registrations for one event. A single conditional `UPDATE` on a counter column would also work but needs a stored counter that must be kept in sync |
| Prisma with raw SQL where needed          | Typed queries and migrations, with `$queryRaw` (parameterised) for the lock and raw SQL in the migration for rules Prisma cannot model                                                                     |
| Shared Zod schemas                        | The API and the forms validate with the same rules, so they cannot drift apart                                                                                                                             |
| `routes → controllers → services` layers  | Routes only wire middleware, controllers only handle HTTP, services hold rules and are the only layer that uses the database. Easy to find and test the rules                                              |
| 404 for other people's resources          | Does not reveal whether an event exists                                                                                                                                                                    |
| Cookie-based JWT                          | Not readable from JavaScript (limits XSS damage); `SameSite=Lax` and JSON-only APIs prevent cross-site form posts                                                                                          |
| Store UTC plus the IANA zone              | Correct across daylight-saving changes and for viewers in other zones                                                                                                                                      |
| Integration tests against real PostgreSQL | The rules that matter (locks, indexes, constraints) do not exist in a mock                                                                                                                                 |
| Mantine for UI                            | Complete component set (tables, modals, date-time picker, notifications) with little custom CSS, so time went into correctness                                                                             |

## Assumptions

- Anyone can sign up as either organizer or attendee; a user has exactly one role.
- Only published events appear in the public list. The list shows upcoming events; a canceled
  event's page stays reachable by link so registered attendees can see it was canceled.
- Registration closes when the event starts. Canceling a registration is allowed until then.
- Once an event has started it can no longer be edited or canceled. A canceled event cannot be
  reopened.
- An event with registrations cannot be moved back to draft (attendees would lose sight of it).
- After canceling, an attendee can register again if places are left.
- "Capacity" means the maximum number of active registrations; there is no waitlist.

## Trade-offs and shortcuts

- **Open role choice on sign-up.** Acceptable for a demo; a real product would verify or
  invite organizers.
- **Tokens cannot be revoked early.** Logout clears the cookie, but a stolen token stays valid
  until it expires (1 day). Production would use short-lived tokens with refresh tokens or
  server-side sessions.
- **No rate limiting** on login or sign-up, and no email verification or password reset.
- **Row lock per event.** For an event with extreme traffic (thousands of registrations per
  second on one event) the lock becomes a queue; a counter with a conditional `UPDATE`, or a
  queue in front, would scale further. For normal event sizes it is the simplest correct
  approach.
- **Frontend tests are unit tests only.** The UI was checked by hand in a browser (every flow,
  desktop and phone width) but there are no component or end-to-end tests yet.
- **One JavaScript bundle** (~500 KB minified). Splitting it per page would speed up first load.
- **Not deployed**, as agreed for this assignment.

## What is complete, what is not

**Complete**

- Organizer: create (draft or published), edit, cancel with confirmation, dashboard with
  stats, attendee list with active and canceled registrations.
- Attendee: browse with search and paging, event detail, register, cancel, "My registrations"
  with upcoming, past and all.
- Backend role and ownership checks on every route, with a test that catches unprotected routes.
- Capacity enforced under concurrency, with automated tests and a live demo script.
- Time-zone aware events, validation with per-field errors, loading, empty and error states.
- Agents file, four skills, guardrail hook, pre-commit and pre-push hooks, CI.

**Not done / would improve next**

- Waitlist when an event is full, and email notifications (registration, cancellation).
- End-to-end tests (Playwright) for the main flows, and component tests.
- Rate limiting, refresh tokens, email verification, password reset.
- Pagination for the organizer dashboard and attendee list (fine at demo sizes).
- CSV export of attendees, event images, editing your profile.
- Code-splitting the frontend bundle, and deployment with a managed PostgreSQL.

## AI usage

The app was built with **Claude Code** as a pair programmer. I set the direction, made the
decisions (database, stack, rules, UI library) and reviewed the work phase by phase; Claude
Code proposed designs, wrote most of the code and tests, and ran the checks.

How the AI-development setup was used:

- **Agents file:** [`AGENTS.md`](AGENTS.md) holds the project rules for any AI tool (the four
  correctness rules, layering, conventions, commands, the API table and agent rules).
  [`CLAUDE.md`](CLAUDE.md) imports it, so Claude Code and other tools read the same rules. It
  was written first and kept up to date as the project grew.
- **Skills:** [`.claude/skills/`](.claude/skills/) has step-by-step playbooks for the
  repeatable tasks: [adding an API endpoint](.claude/skills/add-api-endpoint/SKILL.md) (with
  role and ownership checks), [writing API tests](.claude/skills/write-api-tests/SKILL.md)
  (including concurrency), [changing the database](.claude/skills/add-db-migration/SKILL.md)
  and [adding a page](.claude/skills/add-frontend-page/SKILL.md). They capture the patterns the
  existing code follows, so a new endpoint gets the same checks as the old ones.
- **Guardrails:** the Claude Code `PreToolUse` hook (`.claude/hooks/guard.js`) blocked unsafe
  actions during development. It blocked the agent from editing a migration; that showed the
  rule was too broad, so it was refined to block only migrations already committed to git. The
  hooks and CI meant nothing reached GitHub with failing tests, lint or type errors.

What AI helped with, and what was checked by hand:

- **Concurrency was proven, not assumed.** The `FOR UPDATE` lock was removed temporarily to
  confirm the concurrency tests fail without it (several attendees got the single place), then
  restored. The live race script was run against the real server.
- **A real bug found by testing:** stored times were shifted by 5 h 30 min, because the
  database driver sent times without a zone and PostgreSQL applied the server's local zone.
  Fixed by forcing UTC on every connection, with a regression test.
- **Browser testing found three UI bugs** that type checks missed: logout left the previous
  user's name in the header, Chrome's legacy zone name (`Asia/Calcutta`) left the edit form's
  time zone empty, and the header buttons wrapped on phones. All fixed.
- Every AI suggestion was reviewed before committing, and each phase ended with
  `npm run check` passing.

## Project structure

```
apps/api      Express API: routes → controllers → services, Prisma schema, migrations, seed, tests
apps/web      React app: pages, components, typed api/ functions and TanStack Query hooks
packages/shared  Zod schemas, types and error codes used by both
.claude/      Agent guardrail hook, settings and skills
.github/      CI workflow
.husky/       Git hooks
```

See [AGENTS.md](AGENTS.md) for the detailed folder layout, conventions and full API table.
