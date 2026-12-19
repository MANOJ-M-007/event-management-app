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

## Quick start (so far)

```bash
npm install
npm run check   # format check, lint, type check, tests
```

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
