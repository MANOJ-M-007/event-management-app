---
name: add-api-endpoint
description: Add or change a REST endpoint in apps/api with Zod validation, authentication, role and ownership checks, and tests. Use whenever a route, controller or service function is added or changed.
---

# Add an API endpoint

Follow every step in order. Steps 4 and 6 are where access-control bugs come from.

## 1. Decide who may call it, before writing code

| Question      | Options                                                                                 |
| ------------- | --------------------------------------------------------------------------------------- |
| Signed in?    | Public, or behind `authenticate`                                                        |
| Which role?   | Any signed-in user, `requireRole('ORGANIZER')` or `requireRole('ATTENDEE')`             |
| Whose data?   | If it reads or changes an event or a registration, the caller must **own** it           |
| Status codes? | 400 validation, 401 not signed in, 403 wrong role, 404 not found or not yours, 409 rule |

## 2. Shared contract (`packages/shared`)

- Add a Zod schema for the body or query in `src/schemas/<area>.ts`. Path ids use `IdParamSchema`.
- Add the response type to `src/types.ts` and export everything from `src/index.ts`.
- New failure case? Add a code to `src/error-codes.ts`, and friendly wording in
  `apps/web/src/lib/error-messages.ts`.

## 3. Service (`apps/api/src/services/<area>.service.ts`)

- All business rules and all database access go here. Services are the only layer that
  imports `prisma`.
- Throw `new AppError(status, ErrorCode.X, 'Human message', fields?)` for expected failures.

## 4. Ownership: filter by the owner in the same query

```ts
// CORRECT: one query with both ids. Another organizer's event is simply "not found" (404),
// so the API never reveals that it exists.
const event = await prisma.event.findFirst({ where: { id: eventId, organizerId: userId } });
if (!event) throw new AppError(404, ErrorCode.EVENT_NOT_FOUND, 'Event not found');

// WRONG: fetch by id, then compare. Easy to forget on the next endpoint, and a 403 leaks existence.
const event = await prisma.event.findUnique({ where: { id: eventId } });
if (event?.organizerId !== userId) throw new AppError(403 /* ... */);
```

If the endpoint creates registrations or changes capacity, lock the event row first
(`SELECT ... FOR UPDATE` inside `prisma.$transaction`, see `lockOwnedEvent` in
`events.service.ts` and `register` in `registrations.service.ts`) and do every check **after**
the lock, in the same transaction. Checking before locking reintroduces the overbooking race.

## 5. Controller (`apps/api/src/controllers/<area>.controller.ts`)

```ts
export async function update(req: Request, res: Response) {
  const { id } = IdParamSchema.parse(req.params); // never use req.params / req.body unparsed
  const input = UpdateEventSchema.parse(req.body);
  res.json({ event: await eventsService.updateEvent(currentUser(req).id, id, input) });
}
```

- No try/catch: Express 5 forwards thrown errors to `error-handler.ts`, which turns a `ZodError`
  into 400 with per-field messages and an `AppError` into its status.
- Controllers handle HTTP only (status codes, cookies). They never touch the database.

## 6. Route (`apps/api/src/routes/<area>.routes.ts`)

- Attach middleware on the route, or on the whole router:
  `organizerRouter.use(authenticate, requireRole('ORGANIZER'))`.
- A **new router** must be added to `routeTable` in `routes/index.ts`.
- A **public** route must be added to `PUBLIC_ROUTES` in the same file. Every route not listed
  there must return 401 without a cookie; `test/route-protection.test.ts` checks this
  automatically and fails CI otherwise.

## 7. Tests

Follow the `write-api-tests` skill. Minimum for every endpoint: success, validation failure
(400), unauthenticated (automatic), wrong role (403), and for owned resources another user's
access (404, with the data unchanged).

## 8. Frontend and docs

- Typed function in `apps/web/src/api/<area>.ts` and a TanStack Query hook in
  `apps/web/src/hooks/` (see the `add-frontend-page` skill).
- Add the endpoint to the API table in `AGENTS.md`.

## 9. Finish

Run `npm run check`. If something fails, fix the cause. Never weaken a check, skip a test or
disable a lint rule to get green.
