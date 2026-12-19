---
name: add-frontend-page
description: Add or rework a page in apps/web (React, Mantine, TanStack Query, React Router) with a typed API function, a query hook, loading/empty/error states, forms that share the API's Zod schemas, and role guards. Use when adding or changing a screen.
---

# Add a frontend page

## 1. Data access: API function, then hook

- Add a typed function to `src/api/<area>.ts` built on `api<T>()` from `src/api/client.ts`.
  It sends the session cookie and turns every failure into an `ApiError` with a `code`.
- Add a TanStack Query hook in `src/hooks/`, with its key in `src/hooks/query-keys.ts`.
- A mutation must invalidate every query that shows the data it changes. For example,
  registering changes "places left" on the list, the detail page and "My registrations".
- Components never call `fetch` directly.

## 2. Page component (`src/pages/XxxPage.tsx`)

Handle every state, in this order:

```tsx
const { data, isPending, isError, error, refetch } = useThing();

if (isPending) return <LoadingRows />; // or <LoadingCards /> for card grids
if (isError) return <ErrorState error={error} onRetry={() => void refetch()} />;
if (data.length === 0) return <EmptyState title="Nothing here yet" description="..." />;
return <TheRealUi data={data} />;
```

- Report the result of actions with `notifications.show({ color, message })`, using
  `errorMessage(err)` from `src/lib/error-messages.ts` for friendly text.
- Destructive actions (cancel an event, cancel a registration) need a confirmation `Modal`.
- Dates: use the helpers in `src/lib/format-date.ts`. Event times are shown in the event's own
  `timezone`; never format dates by hand.

## 3. Forms

- Use `useForm` from `@mantine/form` with
  `validate: schemaResolver(CreateEventSchema, { sync: true })`, using the **same** Zod schema
  the API uses (imported from `@event-app/shared`), so both sides agree on every rule.
- When the API answers with an `ApiError` that has `fields`, call `form.setErrors(err.fields)`
  so server errors (e.g. capacity below registrations) appear under the right input.

## 4. Route and guard

- Register the route in `src/router.tsx`. Wrap role-specific pages with `organizer(<Page />)`
  or `attendee(<Page />)`, which use `RequireRole`.
- The guard is only for user experience. The API must enforce access by itself (see the
  `add-api-endpoint` skill); hiding a page is not security.
- Add a nav link in `src/components/layout/AppLayout.tsx` if users should reach the page from
  the header.

## 5. Check it in a real browser

Type checks do not prove a page works. Run `npm run dev` and try the page signed out, as an
attendee and as an organizer, at desktop and phone width, including the loading, empty and
error states (stop the API to see the error state). Finish with `npm run check`.
