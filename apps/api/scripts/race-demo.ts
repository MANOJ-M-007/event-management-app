/**
 * Live demo of the last-place race against the RUNNING API (npm run dev).
 *
 *   npm run demo:race --workspace @event-app/api            # 20 people, 1 place
 *   npm run demo:race --workspace @event-app/api -- 50 3    # 50 people, 3 places
 *
 * It logs in as the demo organizer, creates a published event with N places, signs up M new
 * attendees, then fires all M registration requests at the same moment over real HTTP.
 * Requires seeded data (npm run db:setup). Development only.
 */
import type { ApiErrorBody, EventDetail, EventSummary } from '@event-app/shared';

// Response shapes this script reads.
type Body = Partial<ApiErrorBody> & { event?: EventSummary | EventDetail };

const API = process.env.API_URL ?? 'http://localhost:4000/api';
const people = Number(process.argv[2] ?? 20);
const places = Number(process.argv[3] ?? 1);

async function call(path: string, init: RequestInit & { cookie?: string } = {}) {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init.cookie ? { Cookie: init.cookie } : {}),
    },
  });
  const cookie = res.headers.get('set-cookie')?.split(';')[0];
  const body = (res.status === 204 ? {} : await res.json()) as Body;
  return { status: res.status, body, cookie };
}

async function main() {
  const login = await call('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'asha@demo.test', password: 'Password123!' }),
  });
  if (login.status !== 200) throw new Error('Login failed. Is the API running and seeded?');

  const date = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10);
  const created = await call('/organizer/events', {
    method: 'POST',
    cookie: login.cookie,
    body: JSON.stringify({
      title: `Race demo (${places} place${places > 1 ? 's' : ''})`,
      description: 'Created by scripts/race-demo.ts',
      startsAtLocal: `${date}T18:00`,
      timezone: 'Asia/Kolkata',
      venue: 'Demo venue',
      capacity: places,
      status: 'PUBLISHED',
    }),
  });
  const eventId = created.body.event?.id;
  if (!eventId) throw new Error(`Could not create event: ${JSON.stringify(created.body)}`);
  console.info(`Created event ${eventId} with ${places} place(s).`);

  const run = Date.now();
  const cookies = await Promise.all(
    Array.from({ length: people }, async (_, i) => {
      const r = await call('/auth/signup', {
        method: 'POST',
        body: JSON.stringify({
          name: `Racer ${i + 1}`,
          email: `racer${i + 1}-${run}@demo.test`,
          password: 'Password123!',
          role: 'ATTENDEE',
        }),
      });
      return r.cookie;
    }),
  );
  console.info(`Signed up ${people} attendees. Firing ${people} registrations at once...`);

  const results = await Promise.all(
    cookies.map((cookie) => call(`/events/${eventId}/registrations`, { method: 'POST', cookie })),
  );
  const tally = new Map<string, number>();
  for (const r of results) {
    const key = r.status === 201 ? '201 registered' : `${r.status} ${r.body.error?.code}`;
    tally.set(key, (tally.get(key) ?? 0) + 1);
  }
  console.table(Object.fromEntries(tally));

  const detail = await call(`/events/${eventId}`);
  if (!detail.body.event) throw new Error('Could not load the event');
  const { capacity, registeredCount, placesLeft } = detail.body.event;
  console.info({ capacity, registeredCount, placesLeft });
  console.info(registeredCount <= capacity ? 'Capacity respected.' : 'OVERBOOKED!');
}

main().catch((err: unknown) => {
  console.error(err);
  process.exitCode = 1;
});
