---
name: add-db-migration
description: Change the database schema with a Prisma migration, including hand-written SQL for rules Prisma cannot express (partial unique indexes, CHECK constraints). Use for any change to apps/api/prisma/schema.prisma.
---

# Add a database migration

## Rules

- **Never edit a committed migration.** Other databases (CI, teammates) have already applied
  it. The guard hook (`.claude/hooks/guard.js`) blocks edits to migration files tracked by git.
- A brand-new, uncommitted migration may be edited before it is applied, to add raw SQL.
- Never run `prisma migrate reset` against the development database without the user's
  explicit OK. The guard blocks it.
- Never read or edit `.env`. Connection strings come from the environment.

## Steps

1. Edit `apps/api/prisma/schema.prisma`. Follow the existing style: `@map` / `@@map` for
   snake_case names, `@db.Uuid` for ids, `@db.Timestamptz(3)` for times.

2. Generate the SQL **without applying it**:

   ```bash
   cd apps/api
   npx prisma migrate dev --name <short_snake_case_name> --create-only
   ```

3. Read the new `prisma/migrations/<timestamp>_<name>/migration.sql`. Look for surprises:
   dropped columns, data loss, or a `DROP INDEX` / `DROP CONSTRAINT` for one of our
   hand-written rules.

4. If you need a rule Prisma cannot express, append it to that new file with a comment that
   says why. Examples already in `20261219102351_init`:

   ```sql
   -- Capacity must be positive, enforced by the database itself.
   ALTER TABLE "events" ADD CONSTRAINT "events_capacity_positive" CHECK ("capacity" > 0);

   -- One ACTIVE registration per user per event; canceled rows don't count, so people can
   -- register again after canceling.
   CREATE UNIQUE INDEX "registrations_one_active_per_user_event"
     ON "registrations" ("event_id", "user_id") WHERE "status" = 'ACTIVE';
   ```

   Mention the new rule in the comment block at the top of `schema.prisma` too.

5. Apply it and regenerate the client:

   ```bash
   npx prisma migrate dev
   ```

6. Check that the schema and the database agree. This should print an empty migration:

   ```bash
   npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script
   ```

7. Add a test in `test/db-rules.test.ts` for every database-level rule (insert a bad row with
   `prisma` and expect it to be rejected). Update `prisma/seed.ts` if demo data needs the new
   column.

8. Run `npm run check`, then commit `schema.prisma` and the migration folder together.
