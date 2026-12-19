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
    src/
      app.ts           Express app factory (middleware + routes)
      server.ts        Starts the HTTP server
      routes/          HTTP layer: parse input, call a service, send a response
      services/        Business rules + database access (ownership checks live here)
      middleware/      auth, role checks, error handling
    prisma/            Database schema, migrations, seed script
    test/              Integration tests (Vitest + Supertest, real PostgreSQL)
  web/                 React + Vite frontend
    src/
      pages/           One component per route
      components/      Reusable UI pieces
      api/             Typed fetch helpers for the backend
packages/
  shared/              Zod schemas and types used by BOTH api and web
.claude/
  settings.json        Claude Code hooks (guardrails)
  hooks/guard.js       Blocks unsafe agent actions
  skills/              Step-by-step playbooks for repeatable tasks
.github/workflows/     CI: format, lint, typecheck, secret scan, tests, build
.husky/                Git hooks: pre-commit and pre-push
```

## Commands

Run everything from the repository root.

| Task                          | Command                 |
| ----------------------------- | ----------------------- |
| Install dependencies          | `npm install`           |
| Start the database (Docker)   | `docker compose up -d`  |
| Start API and web in dev mode | `npm run dev`           |
| Run all tests                 | `npm run test`          |
| Lint                          | `npm run lint`          |
| Format all files              | `npm run format`        |
| Type check every package      | `npm run typecheck`     |
| Scan for committed secrets    | `npm run secrets:check` |
| Everything CI runs, in one go | `npm run check`         |

## Coding conventions

- **TypeScript strict mode** everywhere. No `any`; use `unknown` and narrow it.
- **Validation:** every request body, query and path parameter is parsed with a Zod schema
  from `packages/shared`. Never trust `req.body` directly.
- **Layering:** routes stay thin. Business rules and database queries go in `services/`.
  Routes must not import the Prisma client directly.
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

## Rules for AI agents

1. **Read before you write.** Check the relevant skill in `.claude/skills/` before adding an
   endpoint, a migration, a page or tests, and follow it step by step.
2. **Every new API route needs tests**: at least the success case, a validation failure,
   unauthenticated access (401), and, for organizer resources, another organizer's access (404).
3. **Never bypass the guardrails.** Do not use `git commit --no-verify`, do not disable ESLint
   rules inline to silence an error, do not mark tests `.skip` to get green. Fix the cause.
4. **Never touch secrets.** Do not read, create or edit `.env` files. Add new variables to
   `.env.example` with placeholder values and mention them in the README.
5. **Never edit an existing migration.** Change `schema.prisma` and create a new migration.
6. **Do not change CI workflows or the guardrail hook** unless the user explicitly asks.
7. **Run `npm run check` before saying a task is done**, and report honestly if anything fails.
8. **Keep changes small and focused.** One feature or fix per commit, with a clear message.
9. **Explain non-obvious code** with a short comment on _why_, especially around concurrency
   and access control.

## Guardrails (what enforces the rules above)

| Guardrail                     | Where                      | Blocks                                                                                    |
| ----------------------------- | -------------------------- | ----------------------------------------------------------------------------------------- |
| Claude Code `PreToolUse` hook | `.claude/hooks/guard.js`   | `--no-verify`, force push, `rm -rf`, reading/editing `.env`, editing old migrations or CI |
| Husky pre-commit              | `.husky/pre-commit`        | committing `.env` files, lint/format errors, secrets, type errors                         |
| Husky pre-push                | `.husky/pre-push`          | pushing with failing tests                                                                |
| ESLint rules                  | `eslint.config.js`         | `any`, unsafe raw SQL                                                                     |
| Route-protection test         | `apps/api/test/` (planned) | any non-public route without the auth middleware                                          |
| GitHub Actions CI             | `.github/workflows/ci.yml` | merging code that fails format, lint, types, secrets or tests                             |
