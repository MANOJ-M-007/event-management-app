import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { resetDb } from './helpers/db.js';
import { app, authCookie, createEvent, createUser, daysFromNow } from './helpers/factories.js';
import { prisma } from './helpers/db.js';

beforeEach(resetDb);

describe('GET /api/events (public listing)', () => {
  it('shows only published, upcoming events, soonest first', async () => {
    const org = await createUser('ORGANIZER');
    await createEvent(org.id, { title: 'Later', startsAt: daysFromNow(10) });
    await createEvent(org.id, { title: 'Sooner', startsAt: daysFromNow(2) });
    await createEvent(org.id, { title: 'Draft', status: 'DRAFT' });
    await createEvent(org.id, { title: 'Canceled', status: 'CANCELED' });
    await createEvent(org.id, { title: 'Past', startsAt: daysFromNow(-1) });

    const res = await request(app).get('/api/events');

    expect(res.status).toBe(200);
    expect(res.body.items.map((e: { title: string }) => e.title)).toEqual(['Sooner', 'Later']);
    expect(res.body.total).toBe(2);
  });

  it('reports registered count and places left (canceled registrations do not count)', async () => {
    const org = await createUser('ORGANIZER');
    const [a, b] = [await createUser('ATTENDEE'), await createUser('ATTENDEE')];
    const event = await createEvent(org.id, { capacity: 5 });
    await prisma.registration.create({ data: { eventId: event.id, userId: a.id } });
    await prisma.registration.create({
      data: { eventId: event.id, userId: b.id, status: 'CANCELED', canceledAt: new Date() },
    });

    const res = await request(app).get('/api/events');

    expect(res.body.items[0]).toMatchObject({
      registeredCount: 1,
      placesLeft: 4,
      isRegistrationOpen: true,
    });
  });

  it('paginates and searches by title', async () => {
    const org = await createUser('ORGANIZER');
    for (let i = 1; i <= 5; i++) {
      await createEvent(org.id, { title: `Meetup ${i}`, startsAt: daysFromNow(i) });
    }
    await createEvent(org.id, { title: 'Workshop', startsAt: daysFromNow(9) });

    const page2 = await request(app).get('/api/events?page=2&pageSize=2');
    expect(page2.body.items.map((e: { title: string }) => e.title)).toEqual([
      'Meetup 3',
      'Meetup 4',
    ]);
    expect(page2.body.totalPages).toBe(3);

    const search = await request(app).get('/api/events?q=work');
    expect(search.body.items).toHaveLength(1);
  });

  it('returns an empty list (not an error) when there are no events', async () => {
    const res = await request(app).get('/api/events');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ items: [], total: 0 });
  });
});

describe('GET /api/events/:id (public detail)', () => {
  it('returns 404 for a draft, as if it did not exist', async () => {
    const org = await createUser('ORGANIZER');
    const draft = await createEvent(org.id, { status: 'DRAFT' });
    const res = await request(app).get(`/api/events/${draft.id}`);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('EVENT_NOT_FOUND');
  });

  it('shows a canceled event with registration closed', async () => {
    const org = await createUser('ORGANIZER');
    const event = await createEvent(org.id, { status: 'CANCELED' });
    const res = await request(app).get(`/api/events/${event.id}`);
    expect(res.status).toBe(200);
    expect(res.body.event).toMatchObject({ status: 'CANCELED', isRegistrationOpen: false });
  });

  it('includes the signed-in attendee’s own registration', async () => {
    const org = await createUser('ORGANIZER');
    const attendee = await createUser('ATTENDEE');
    const event = await createEvent(org.id);
    const reg = await prisma.registration.create({
      data: { eventId: event.id, userId: attendee.id },
    });

    const anonymous = await request(app).get(`/api/events/${event.id}`);
    expect(anonymous.body.event.myRegistration).toBeNull();

    const signedIn = await request(app)
      .get(`/api/events/${event.id}`)
      .set('Cookie', authCookie(attendee));
    expect(signedIn.body.event.myRegistration).toEqual({ id: reg.id, status: 'ACTIVE' });
  });

  it('returns 400 for a malformed id', async () => {
    const res = await request(app).get('/api/events/not-a-uuid');
    expect(res.status).toBe(400);
  });
});
