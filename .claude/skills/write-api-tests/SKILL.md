---
name: write-api-tests
description: Write integration tests for apps/api endpoints against the real PostgreSQL test database, covering access control, validation, business rules and concurrency. Use when adding or changing an endpoint or a business rule.
---

# Write API tests

Our tests are integration tests: the real Express app (Supertest) against a real PostgreSQL
test database. We do not mock Prisma, because the rules that matter most (row locks, the
partial unique index, CHECK constraints) only exist in the real database.

## What the setup already does

- `test/setup-env.ts` points `DATABASE_URL` at `TEST_DATABASE_URL`, and `test/test-db-url.ts`
  refuses any database whose name does not contain "test", so tests can never wipe dev data.
- `test/global-setup.ts` applies all migrations once per run.
- Test files run one at a time (`fileParallelism: false`) because they share one database.

## Skeleton

```ts
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { prisma, resetDb } from './helpers/db.js';
import { app, authCookie, createEvent, createUser, daysFromNow } from './helpers/factories.js';

beforeEach(resetDb); // every test starts from empty tables

describe('PATCH /api/organizer/events/:id', () => {
  it('lets the owner change the title', async () => {
    const org = await createUser('ORGANIZER');
    const event = await createEvent(org.id);
    const res = await request(app)
      .patch(`/api/organizer/events/${event.id}`)
      .set('Cookie', authCookie(org))
      .send({ title: 'New title' });
    expect(res.status).toBe(200);
    expect(res.body.event.title).toBe('New title');
  });
});
```

Helpers in `test/helpers/factories.ts`:

| Helper                           | Use                                                                                                           |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `createUser(role, overrides?)`   | Insert a user (password `TEST_PASSWORD`)                                                                      |
| `authCookie(user)`               | A valid session cookie without calling the login endpoint (fast)                                              |
| `loginAs(user)`                  | A Supertest agent that really logs in (for auth-flow tests)                                                   |
| `createEvent(orgId, overrides?)` | Insert an event directly, so past, draft or canceled events can be made even though the API would refuse them |
| `daysFromNow(n)`                 | A `Date` n days away (negative for the past)                                                                  |
| `localInput(n, 'HH:mm')`         | The `"YYYY-MM-DDTHH:mm"` string the API accepts as `startsAtLocal`                                            |

## Checklist for every endpoint

1. **Success**: the status code and the important response fields.
2. **Validation**: bad input returns 400 with `error.code === 'VALIDATION_ERROR'` and the field
   name in `error.fields`. Use `it.each` for several bad inputs.
3. **Unauthenticated (401)**: covered automatically by `route-protection.test.ts`, as long as
   the route is not in `PUBLIC_ROUTES`.
4. **Wrong role (403)**: an attendee calling an organizer route, or the reverse.
5. **Ownership (404)**: a second user of the same role gets 404, and you check in the database
   that nothing changed.
6. **Business rules**: one test per rule, asserting the exact error code (e.g. `EVENT_FULL`).
7. **Database state**: when it matters, read the database with `prisma` instead of trusting the
   response alone.

## Concurrency tests

For any rule that must hold under simultaneous requests, fire the requests in parallel and
check the invariant afterwards (see `test/concurrency.test.ts`):

```ts
const results = await Promise.all(attendees.map((a) => register(event.id, a)));
expect(results.filter((r) => r.status === 201)).toHaveLength(1);
expect(await prisma.registration.count({ where: { eventId: event.id, status: 'ACTIVE' } })).toBe(1);
```

**Prove the test can fail.** Temporarily remove the protection (for example the `FOR UPDATE`),
run the test, watch it fail, then restore the code. A concurrency test that has never failed
proves nothing.

## Rules

- Never commit `.skip` or `.only`, and never loosen an assertion just to get green.
- Run everything with `npm run test` from the root, or one file with
  `npx vitest run test/<file>.test.ts` from `apps/api`.
