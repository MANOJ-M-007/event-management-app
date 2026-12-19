# AGENTS.md

Instructions for AI coding agents (Claude Code, Codex, Cursor, etc.) working in this repository.
Humans are welcome to read it too: it is the short version of how this codebase works.

## Project overview

An event management app. **Organizers** create and manage events and see who registered.
**Attendees** browse published events, register, and cancel their registrations.

The most important correctness rules (never weaken these):

1. **Capacity is never exceeded**, even when many people register for the last place at once.
   Registration runs in a transaction that locks the event row (`SELECT … FOR UPDATE`).
2. **One active registration per attendee per event**, enforced by a partial unique index in
   PostgreSQL, not only by application code.
3. **Access control lives in the backend.** Every non-public route has authentication, a role
   check where needed, and an ownership check for organizer resources. Hiding UI is not security.
4. **Capacity cannot be lowered below active registrations**, checked under the same row lock.

## Folder structure

```
apps/
  api/                 Express + TypeScript backend
    prisma/            schema.prisma, migrations/, seed.ts
    src/
      app.ts           Express app factory (middleware + routes)
      server.ts        Starts the HTTP server
      config/          env.ts: validates environment variables at startup
      routes/          URL → middleware (auth, role, validation) → controller. No logic.
      controllers/     Parse input with a shared Zod schema, call a service, send the response
      services/        Business rules + database access (ownership checks live here)
      middleware/      authenticate, require-role, error-handler
      lib/             prisma client, AppError, jwt, password
    test/              Integration tests (Vitest + Supertest, real PostgreSQL)
  web/                 React + Vite + Mantine frontend
    src/
      router.tsx       All routes and route guards
      api/             One typed fetch module per backend area (auth, events, …)
      hooks/           TanStack Query hooks wrapping the api/ functions
      context/         AuthContext (current user, login, logout)
      pages/           One component per route
      components/      Reusable UI (layout, events, feedback states, auth guards)
      lib/             Date formatting (Luxon), error-code → message mapping
packages/
  shared/              Zod schemas, types and error codes used by BOTH api and web
.claude/
  settings.json        Claude Code hooks (guardrails)
  hooks/guard.js       Blocks unsafe agent actions
  skills/              Step-by-step playbooks for repeatable tasks
.github/workflows/     CI: format, lint, typecheck, secret scan, tests, build
.husky/                Git hooks: pre-commit and pre-push
```

## Commands

Run everything from the repository root.

| Task                          | Command                                                |
| ----------------------------- | ------------------------------------------------------ |
| Install dependencies          | `npm install`                                          |
| Start the database (Docker)   | `docker compose up -d`                                 |
| Apply migrations + demo data  | `npm run db:setup`                                     |
| Create a new migration        | `npm run db:migrate -- --name <name>`                  |
| Re-seed demo data             | `npm run db:seed`                                      |
| Start API and web in dev mode | `npm run dev`                                          |
| Run all tests (API + web)     | `npm run test`                                         |
| Race demo for the last place  | `npm run demo:race --workspace @event-app/api -- 30 3` |
| Lint                          | `npm run lint`                                         |
| Format all files              | `npm run format`                                       |
| Type check every package      | `npm run typecheck`                                    |
| Scan for committed secrets    | `npm run secrets:check`                                |
| Everything CI runs, in one go | `npm run check`                                        |

## Coding conventions

- **TypeScript strict mode** everywhere. No `any`; use `unknown` and narrow it.
- **Validation:** every request body, query and path parameter is parsed with a Zod schema
  from `packages/shared`, inside the controller (`Schema.parse(req.body)`). A `ZodError` becomes a
  400 with per-field messages in the error handler. Never use `req.body` unparsed.
- **Async errors:** Express 5 forwards errors thrown in async handlers to the error handler, so
  no try/catch or wrapper is needed in controllers.
- **Times in the database:** every connection uses `timezone=UTC` (see `lib/prisma.ts`). Do not
  remove it: without it, stored times shift by the server's UTC offset.
- **Layering:** `routes → controllers → services`. Routes only wire middleware to a controller.
  Controllers handle HTTP (status codes, cookies) and never touch the database. Services hold
  business rules and are the only layer that imports the Prisma client.
- **Frontend data:** every backend call is a typed function in `apps/web/src/api/` and is used
  through a TanStack Query hook in `hooks/`. Components never call `fetch` directly.
- **UI:** Mantine v7 components. Every data view handles loading, empty and error states.
- **Errors:** throw `AppError(status, code, message)` from services. The error middleware turns
  it into `{ "error": { "code", "message", "fields?" } }`. The frontend shows messages by `code`.
- **Ownership:** query organizer resources with both IDs, e.g.
  `where: { id: eventId, organizerId: user.id }`. If nothing matches, return **404** (not 403),
  so the API does not reveal that another organizer's event exists.
- **Dates:** store `startsAt` as UTC (`timestamptz`) plus the event's IANA `timezone`
  (e.g. `Asia/Kolkata`). Convert only at the edges (form input, display).
- **Raw SQL:** only through Prisma's `$queryRaw` tagged template. `$queryRawUnsafe` is banned
  by ESLint.
- **Formatting:** Prettier decides. Don't hand-format.
- **Naming:** files in `kebab-case.ts`, React components in `PascalCase.tsx`.

## API

All responses are JSON. Errors always look like
`{ "error": { "code": "EVENT_FULL", "message": "…", "fields": { … } } }`.
Status codes: 400 validation, 401 not signed in, 403 wrong role, 404 not found or not yours,
409 business-rule conflict.

| Method | Path                                  | Access            |
| ------ | ------------------------------------- | ----------------- |
| POST   | `/api/auth/signup`                    | Public            |
| POST   | `/api/auth/login`                     | Public            |
| POST   | `/api/auth/logout`                    | Signed in         |
| GET    | `/api/auth/me`                        | Signed in         |
| GET    | `/api/events`                         | Public            |
| GET    | `/api/events/:id`                     | Public            |
| POST   | `/api/events/:id/registrations`       | Attendee          |
| GET    | `/api/me/registrations`               | Attendee          |
| DELETE | `/api/me/registrations/:id`           | Attendee (owner)  |
| GET    | `/api/organizer/events`               | Organizer         |
| POST   | `/api/organizer/events`               | Organizer         |
| GET    | `/api/organizer/events/:id`           | Organizer (owner) |
| PATCH  | `/api/organizer/events/:id`           | Organizer (owner) |
| POST   | `/api/organizer/events/:id/cancel`    | Organizer (owner) |
| GET    | `/api/organizer/events/:id/attendees` | Organizer (owner) |

## Rules for AI agents

1. **Read before you write.** Check the relevant skill before starting, and follow it step by
   step:

   | Task                                | Skill                                                            |
   | ----------------------------------- | ---------------------------------------------------------------- |
   | Add or change an API endpoint       | [`add-api-endpoint`](.claude/skills/add-api-endpoint/SKILL.md)   |
   | Write API tests (incl. concurrency) | [`write-api-tests`](.claude/skills/write-api-tests/SKILL.md)     |
   | Change the database schema          | [`add-db-migration`](.claude/skills/add-db-migration/SKILL.md)   |
   | Add or change a frontend page       | [`add-frontend-page`](.claude/skills/add-frontend-page/SKILL.md) |

2. **Every new API route needs tests**: at least the success case, a validation failure,
   unauthenticated access (401), and, for organizer resources, another organizer's access (404).
3. **Never bypass the guardrails.** Do not use `git commit --no-verify`, do not disable ESLint
   rules inline to silence an error, do not mark tests `.skip` to get green. Fix the cause.
4. **Never touch secrets.** Do not read, create or edit `.env` files. Add new variables to
   `.env.example` with placeholder values and mention them in the README.
5. **Never edit a committed migration.** Change `schema.prisma` and create a new migration. You
   may edit a migration only while it is new and uncommitted (to add raw SQL such as partial
   indexes or CHECK constraints). New routers must be added to `routeTable` in
   `apps/api/src/routes/index.ts`; public routes must also be added to `PUBLIC_ROUTES`.
6. **Do not change CI workflows or the guardrail hook** unless the user explicitly asks.
7. **Run `npm run check` before saying a task is done**, and report honestly if anything fails.
8. **Keep changes small and focused.** One feature or fix per commit, with a clear message.
9. **Explain non-obvious code** with a short comment on _why_, especially around concurrency
   and access control.

## Guardrails (what enforces the rules above)

| Guardrail                     | Where                                    | Blocks                                                                                          |
| ----------------------------- | ---------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Claude Code `PreToolUse` hook | `.claude/hooks/guard.js`                 | `--no-verify`, force push, `rm -rf`, reading/editing `.env`, editing committed migrations or CI |
| Husky pre-commit              | `.husky/pre-commit`                      | committing `.env` files, lint/format errors, secrets, type errors                               |
| Husky pre-push                | `.husky/pre-push`                        | pushing with failing tests                                                                      |
| ESLint rules                  | `eslint.config.js`                       | `any`, unsafe raw SQL                                                                           |
| Route-protection test         | `apps/api/test/route-protection.test.ts` | any non-public route without the auth middleware                                                |
| GitHub Actions CI             | `.github/workflows/ci.yml`               | merging code that fails format, lint, types, secrets or tests                                   |
