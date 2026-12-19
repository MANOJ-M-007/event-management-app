import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { prisma, resetDb } from './helpers/db.js';
import { app, authCookie, createEvent, createUser, daysFromNow } from './helpers/factories.js';

beforeEach(resetDb);

function register(eventId: string, user: { id: string }) {
  return request(app).post(`/api/events/${eventId}/registrations`).set('Cookie', authCookie(user));
}

function cancel(registrationId: string, user: { id: string }) {
  return request(app)
    .delete(`/api/me/registrations/${registrationId}`)
    .set('Cookie', authCookie(user));
}

describe('POST /api/events/:id/registrations', () => {
  it('registers an attendee and returns the registration with event details', async () => {
    const org = await createUser('ORGANIZER');
    const attendee = await createUser('ATTENDEE');
    const event = await createEvent(org.id, { capacity: 5 });

    const res = await register(event.id, attendee);

    expect(res.status).toBe(201);
    expect(res.body.registration).toMatchObject({
      status: 'ACTIVE',
      event: { id: event.id, registeredCount: 1, placesLeft: 4 },
    });
  });

  it('prevents duplicate registration (409 ALREADY_REGISTERED)', async () => {
    const org = await createUser('ORGANIZER');
    const attendee = await createUser('ATTENDEE');
    const event = await createEvent(org.id);

    expect((await register(event.id, attendee)).status).toBe(201);
    const dup = await register(event.id, attendee);

    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('ALREADY_REGISTERED');
    expect(await prisma.registration.count({ where: { eventId: event.id } })).toBe(1);
  });

  it('rejects when the event is full (409 EVENT_FULL)', async () => {
    const org = await createUser('ORGANIZER');
    const event = await createEvent(org.id, { capacity: 2 });
    await register(event.id, await createUser('ATTENDEE'));
    await register(event.id, await createUser('ATTENDEE'));

    const res = await register(event.id, await createUser('ATTENDEE'));

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EVENT_FULL');
  });

  it('rejects canceled (409), started (409) and draft (404) events', async () => {
    const org = await createUser('ORGANIZER');
    const attendee = await createUser('ATTENDEE');
    const canceled = await createEvent(org.id, { status: 'CANCELED' });
    const started = await createEvent(org.id, { startsAt: daysFromNow(-0.01) });
    const draft = await createEvent(org.id, { status: 'DRAFT' });

    const a = await register(canceled.id, attendee);
    const b = await register(started.id, attendee);
    const c = await register(draft.id, attendee);

    expect([a.status, a.body.error.code]).toEqual([409, 'EVENT_NOT_OPEN']);
    expect([b.status, b.body.error.code]).toEqual([409, 'EVENT_STARTED']);
    expect([c.status, c.body.error.code]).toEqual([404, 'EVENT_NOT_FOUND']);
  });

  it('forbids organizers from registering (403)', async () => {
    const org = await createUser('ORGANIZER');
    const event = await createEvent(org.id);
    expect((await register(event.id, org)).status).toBe(403);
  });
});

describe('DELETE /api/me/registrations/:id (cancel)', () => {
  it('releases the place so someone else can register', async () => {
    const org = await createUser('ORGANIZER');
    const event = await createEvent(org.id, { capacity: 1 });
    const first = await createUser('ATTENDEE');
    const second = await createUser('ATTENDEE');

    const reg = await register(event.id, first);
    expect((await register(event.id, second)).body.error.code).toBe('EVENT_FULL');

    const canceled = await cancel(reg.body.registration.id, first);
    expect(canceled.status).toBe(200);
    expect(canceled.body.registration).toMatchObject({
      status: 'CANCELED',
      event: { placesLeft: 1 },
    });
    expect(canceled.body.registration.canceledAt).toEqual(expect.any(String));

    expect((await register(event.id, second)).status).toBe(201);
  });

  it('lets an attendee register again after canceling', async () => {
    const org = await createUser('ORGANIZER');
    const attendee = await createUser('ATTENDEE');
    const event = await createEvent(org.id);

    const reg = await register(event.id, attendee);
    await cancel(reg.body.registration.id, attendee);
    expect((await register(event.id, attendee)).status).toBe(201);
  });

  it('cannot cancel someone else’s registration (404)', async () => {
    const org = await createUser('ORGANIZER');
    const owner = await createUser('ATTENDEE');
    const intruder = await createUser('ATTENDEE');
    const event = await createEvent(org.id);
    const reg = await register(event.id, owner);

    const res = await cancel(reg.body.registration.id, intruder);

    expect(res.status).toBe(404);
    const stillActive = await prisma.registration.findUniqueOrThrow({
      where: { id: reg.body.registration.id },
    });
    expect(stillActive.status).toBe('ACTIVE');
  });

  it('cannot cancel after the event has started (409)', async () => {
    const org = await createUser('ORGANIZER');
    const attendee = await createUser('ATTENDEE');
    const event = await createEvent(org.id, { startsAt: daysFromNow(-1) });
    const reg = await prisma.registration.create({
      data: { eventId: event.id, userId: attendee.id },
    });

    const res = await cancel(reg.id, attendee);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EVENT_STARTED');
  });
});

describe('GET /api/me/registrations', () => {
  it('lists upcoming registrations with event details; canceled ones are marked', async () => {
    const org = await createUser('ORGANIZER');
    const attendee = await createUser('ATTENDEE');
    const soon = await createEvent(org.id, { title: 'Soon', startsAt: daysFromNow(2) });
    const later = await createEvent(org.id, { title: 'Later', startsAt: daysFromNow(9) });
    const past = await createEvent(org.id, { title: 'Past', startsAt: daysFromNow(-3) });
    await prisma.registration.create({ data: { eventId: later.id, userId: attendee.id } });
    await prisma.registration.create({ data: { eventId: past.id, userId: attendee.id } });
    await prisma.registration.create({
      data: { eventId: soon.id, userId: attendee.id, status: 'CANCELED', canceledAt: new Date() },
    });

    const res = await request(app).get('/api/me/registrations').set('Cookie', authCookie(attendee));

    expect(res.status).toBe(200);
    expect(
      res.body.registrations.map((r: { status: string; event: { title: string } }) => [
        r.event.title,
        r.status,
      ]),
    ).toEqual([
      ['Later', 'ACTIVE'],
      ['Soon', 'CANCELED'],
    ]);

    const pastRes = await request(app)
      .get('/api/me/registrations?scope=past')
      .set('Cookie', authCookie(attendee));
    expect(pastRes.body.registrations).toHaveLength(1);
  });

  it('never shows another attendee’s registrations', async () => {
    const org = await createUser('ORGANIZER');
    const me = await createUser('ATTENDEE');
    const someoneElse = await createUser('ATTENDEE');
    const event = await createEvent(org.id);
    await prisma.registration.create({ data: { eventId: event.id, userId: someoneElse.id } });

    const res = await request(app).get('/api/me/registrations').set('Cookie', authCookie(me));
    expect(res.body.registrations).toEqual([]);
  });
});
