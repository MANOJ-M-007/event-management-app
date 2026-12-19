import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { prisma, resetDb } from './helpers/db.js';
import {
  app,
  authCookie,
  createEvent,
  createUser,
  daysFromNow,
  localInput,
} from './helpers/factories.js';

beforeEach(resetDb);

const validEvent = () => ({
  title: 'React Kochi Meetup',
  description: 'Talks and networking',
  startsAtLocal: localInput(7, '18:30'),
  endsAtLocal: localInput(7, '21:00'),
  timezone: 'Asia/Kolkata',
  venue: 'Infopark, Kochi',
  capacity: 50,
  status: 'PUBLISHED',
});

describe('POST /api/organizer/events (create)', () => {
  it('creates an event and converts the local time in its time zone to UTC', async () => {
    const org = await createUser('ORGANIZER');
    const res = await request(app)
      .post('/api/organizer/events')
      .set('Cookie', authCookie(org))
      .send(validEvent());

    expect(res.status).toBe(201);
    // 18:30 in Asia/Kolkata (UTC+05:30) is 13:00 UTC.
    expect(res.body.event.startsAt).toMatch(/T13:00:00\.000Z$/);
    expect(res.body.event).toMatchObject({
      timezone: 'Asia/Kolkata',
      status: 'PUBLISHED',
      registeredCount: 0,
      placesLeft: 50,
      organizer: { id: org.id },
    });
  });

  it.each([
    ['missing title', { title: '' }, 'title'],
    ['zero capacity', { capacity: 0 }, 'capacity'],
    ['negative capacity', { capacity: -5 }, 'capacity'],
    ['fractional capacity', { capacity: 2.5 }, 'capacity'],
    ['invalid time zone', { timezone: 'Mars/Olympus' }, 'timezone'],
    ['bad date format', { startsAtLocal: '26/12/2026 6pm' }, 'startsAtLocal'],
    ['end before start', { endsAtLocal: localInput(7, '17:00') }, 'endsAtLocal'],
    ['start in the past', { startsAtLocal: localInput(-1), endsAtLocal: null }, 'startsAtLocal'],
    ['canceled status on create', { status: 'CANCELED' }, 'status'],
  ])('rejects %s with 400 and a field error', async (_name, override, field) => {
    const org = await createUser('ORGANIZER');
    const res = await request(app)
      .post('/api/organizer/events')
      .set('Cookie', authCookie(org))
      .send({ ...validEvent(), ...override });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.fields).toHaveProperty(field);
  });

  it('forbids attendees (403)', async () => {
    const attendee = await createUser('ATTENDEE');
    const res = await request(app)
      .post('/api/organizer/events')
      .set('Cookie', authCookie(attendee))
      .send(validEvent());
    expect(res.status).toBe(403);
  });
});

describe('ownership: an organizer can only touch their own events', () => {
  async function setup() {
    const owner = await createUser('ORGANIZER');
    const other = await createUser('ORGANIZER');
    const event = await createEvent(owner.id);
    return { owner, other, event };
  }

  it('another organizer gets 404 on view, edit, cancel and attendee list', async () => {
    const { other, event } = await setup();
    const cookie = authCookie(other);

    const responses = await Promise.all([
      request(app).get(`/api/organizer/events/${event.id}`).set('Cookie', cookie),
      request(app)
        .patch(`/api/organizer/events/${event.id}`)
        .set('Cookie', cookie)
        .send({ title: 'Hijacked' }),
      request(app).post(`/api/organizer/events/${event.id}/cancel`).set('Cookie', cookie),
      request(app).get(`/api/organizer/events/${event.id}/attendees`).set('Cookie', cookie),
    ]);

    for (const res of responses) {
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('EVENT_NOT_FOUND');
    }
    const unchanged = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(unchanged).toMatchObject({ title: 'Test event', status: 'PUBLISHED' });
  });

  it('an attendee gets 403 on organizer routes, even for a real event id', async () => {
    const { event } = await setup();
    const attendee = await createUser('ATTENDEE');
    const res = await request(app)
      .get(`/api/organizer/events/${event.id}/attendees`)
      .set('Cookie', authCookie(attendee));
    expect(res.status).toBe(403);
  });

  it('the dashboard lists only the organizer’s own events, with counts', async () => {
    const { owner, other, event } = await setup();
    await createEvent(other.id, { title: 'Not mine' });
    const attendee = await createUser('ATTENDEE');
    await prisma.registration.create({ data: { eventId: event.id, userId: attendee.id } });

    const res = await request(app).get('/api/organizer/events').set('Cookie', authCookie(owner));

    expect(res.body.events).toHaveLength(1);
    expect(res.body.events[0]).toMatchObject({
      id: event.id,
      capacity: 10,
      registeredCount: 1,
      placesLeft: 9,
    });
  });
});

describe('PATCH /api/organizer/events/:id (edit)', () => {
  it('updates fields', async () => {
    const org = await createUser('ORGANIZER');
    const event = await createEvent(org.id);
    const res = await request(app)
      .patch(`/api/organizer/events/${event.id}`)
      .set('Cookie', authCookie(org))
      .send({ title: 'New title', capacity: 20 });

    expect(res.status).toBe(200);
    expect(res.body.event).toMatchObject({ title: 'New title', capacity: 20 });
  });

  it('cannot reduce capacity below active registrations, but can reduce it to exactly that', async () => {
    const org = await createUser('ORGANIZER');
    const event = await createEvent(org.id, { capacity: 10 });
    for (let i = 0; i < 3; i++) {
      const a = await createUser('ATTENDEE');
      await prisma.registration.create({ data: { eventId: event.id, userId: a.id } });
    }
    const patch = (capacity: number) =>
      request(app)
        .patch(`/api/organizer/events/${event.id}`)
        .set('Cookie', authCookie(org))
        .send({ capacity });

    const tooLow = await patch(2);
    expect(tooLow.status).toBe(409);
    expect(tooLow.body.error.code).toBe('CAPACITY_BELOW_REGISTRATIONS');

    const exact = await patch(3);
    expect(exact.status).toBe(200);
    expect(exact.body.event).toMatchObject({
      capacity: 3,
      placesLeft: 0,
      isRegistrationOpen: false,
    });
  });

  it('cannot move a published event with registrations back to draft', async () => {
    const org = await createUser('ORGANIZER');
    const event = await createEvent(org.id);
    const a = await createUser('ATTENDEE');
    await prisma.registration.create({ data: { eventId: event.id, userId: a.id } });

    const res = await request(app)
      .patch(`/api/organizer/events/${event.id}`)
      .set('Cookie', authCookie(org))
      .send({ status: 'DRAFT' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('INVALID_STATUS_CHANGE');
  });

  it('publishes a draft', async () => {
    const org = await createUser('ORGANIZER');
    const event = await createEvent(org.id, { status: 'DRAFT' });
    const res = await request(app)
      .patch(`/api/organizer/events/${event.id}`)
      .set('Cookie', authCookie(org))
      .send({ status: 'PUBLISHED' });
    expect(res.body.event.status).toBe('PUBLISHED');
  });

  it('cannot edit a canceled or already-started event', async () => {
    const org = await createUser('ORGANIZER');
    const canceled = await createEvent(org.id, { status: 'CANCELED' });
    const started = await createEvent(org.id, { startsAt: daysFromNow(-1) });

    const a = await request(app)
      .patch(`/api/organizer/events/${canceled.id}`)
      .set('Cookie', authCookie(org))
      .send({ title: 'x'.repeat(5) });
    const b = await request(app)
      .patch(`/api/organizer/events/${started.id}`)
      .set('Cookie', authCookie(org))
      .send({ title: 'x'.repeat(5) });

    expect(a.body.error.code).toBe('INVALID_STATUS_CHANGE');
    expect(b.body.error.code).toBe('EVENT_STARTED');
  });

  it('requires start time and time zone together', async () => {
    const org = await createUser('ORGANIZER');
    const event = await createEvent(org.id);
    const res = await request(app)
      .patch(`/api/organizer/events/${event.id}`)
      .set('Cookie', authCookie(org))
      .send({ startsAtLocal: localInput(5) });
    expect(res.status).toBe(400);
    expect(res.body.error.fields).toHaveProperty('timezone');
  });
});

describe('POST /api/organizer/events/:id/cancel', () => {
  it('cancels the event, keeps registrations, and is idempotent', async () => {
    const org = await createUser('ORGANIZER');
    const event = await createEvent(org.id);
    const a = await createUser('ATTENDEE');
    await prisma.registration.create({ data: { eventId: event.id, userId: a.id } });

    const first = await request(app)
      .post(`/api/organizer/events/${event.id}/cancel`)
      .set('Cookie', authCookie(org));
    const second = await request(app)
      .post(`/api/organizer/events/${event.id}/cancel`)
      .set('Cookie', authCookie(org));

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(second.body.event.status).toBe('CANCELED');
    expect(await prisma.registration.count({ where: { eventId: event.id } })).toBe(1);
  });
});

describe('GET /api/organizer/events/:id/attendees', () => {
  it('lists name, email, registration time and status, active first', async () => {
    const org = await createUser('ORGANIZER');
    const event = await createEvent(org.id);
    const canceledUser = await createUser('ATTENDEE', { name: 'Cara', email: 'cara@test.local' });
    const activeUser = await createUser('ATTENDEE', { name: 'Ben', email: 'ben@test.local' });
    await prisma.registration.create({
      data: {
        eventId: event.id,
        userId: canceledUser.id,
        status: 'CANCELED',
        canceledAt: new Date(),
      },
    });
    await prisma.registration.create({ data: { eventId: event.id, userId: activeUser.id } });

    const res = await request(app)
      .get(`/api/organizer/events/${event.id}/attendees`)
      .set('Cookie', authCookie(org));

    expect(res.status).toBe(200);
    expect(res.body.attendees).toHaveLength(2);
    expect(res.body.attendees[0]).toMatchObject({
      name: 'Ben',
      email: 'ben@test.local',
      status: 'ACTIVE',
    });
    expect(res.body.attendees[0].registeredAt).toEqual(expect.any(String));
    expect(res.body.attendees[1]).toMatchObject({ name: 'Cara', status: 'CANCELED' });
  });
});
