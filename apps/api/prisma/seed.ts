/**
 * Demo data for local development and the walkthrough. Run with `npm run db:seed`.
 * It WIPES existing data first, so it refuses to run in production.
 *
 * Every demo account uses the password below. Dates are relative to "now", so the demo always
 * has upcoming events no matter when it is run.
 */
import { DateTime } from 'luxon';
import { isProduction } from '../src/config/env.js';
import { hashPassword } from '../src/lib/password.js';
import { prisma } from '../src/lib/prisma.js';

const DEMO_PASSWORD = 'Password123!';

/** A wall-clock time in the event's own time zone, N days from today, converted to UTC. */
function at(daysFromNow: number, time: string, zone: string): Date {
  const [hour, minute] = time.split(':').map(Number);
  return DateTime.now()
    .setZone(zone)
    .plus({ days: daysFromNow })
    .set({ hour, minute, second: 0, millisecond: 0 })
    .toUTC()
    .toJSDate();
}

async function main() {
  if (isProduction) {
    throw new Error('Refusing to seed: this script deletes all data.');
  }

  await prisma.registration.deleteMany();
  await prisma.event.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const user = (name: string, email: string, role: 'ORGANIZER' | 'ATTENDEE') =>
    prisma.user.create({ data: { name, email, role, passwordHash } });

  const asha = await user('Asha Menon', 'asha@demo.test', 'ORGANIZER');
  const rahul = await user('Rahul Nair', 'rahul@demo.test', 'ORGANIZER');
  const priya = await user('Priya Das', 'priya@demo.test', 'ATTENDEE');
  const arjun = await user('Arjun Pillai', 'arjun@demo.test', 'ATTENDEE');
  const meera = await user('Meera Iyer', 'meera@demo.test', 'ATTENDEE');

  const kochi = 'Asia/Kolkata';

  const meetup = await prisma.event.create({
    data: {
      organizerId: asha.id,
      title: 'React Kochi Meetup',
      description:
        'An evening of short talks on React 19, server components and testing, followed by networking.',
      startsAt: at(7, '18:30', kochi),
      endsAt: at(7, '21:00', kochi),
      timezone: kochi,
      venue: 'Infopark Phase 1, Kochi',
      capacity: 50,
      status: 'PUBLISHED',
    },
  });

  // Capacity 3 with 2 taken: one place left, handy for demoing "last seat" and "event full".
  const workshop = await prisma.event.create({
    data: {
      organizerId: asha.id,
      title: 'TypeScript Workshop',
      description: 'Hands-on, small-group workshop on advanced TypeScript types. Bring a laptop.',
      startsAt: at(14, '10:00', kochi),
      endsAt: at(14, '13:00', kochi),
      timezone: kochi,
      venue: 'Technopark, Thiruvananthapuram',
      capacity: 3,
      status: 'PUBLISHED',
    },
  });

  await prisma.event.create({
    data: {
      organizerId: asha.id,
      title: 'Design Systems Talk',
      description: 'Still being planned, so this draft is not visible to attendees.',
      startsAt: at(30, '17:00', kochi),
      timezone: kochi,
      venue: 'To be confirmed',
      capacity: 40,
      status: 'DRAFT',
    },
  });

  await prisma.event.create({
    data: {
      organizerId: asha.id,
      title: 'Cloud Summit',
      description: 'Canceled because of a venue issue.',
      startsAt: at(10, '09:30', kochi),
      timezone: kochi,
      venue: 'Lulu Convention Centre, Kochi',
      capacity: 200,
      status: 'CANCELED',
    },
  });

  const past = await prisma.event.create({
    data: {
      organizerId: asha.id,
      title: 'Hack Night',
      description: 'Already happened, so it is hidden from the public listing.',
      startsAt: at(-5, '19:00', kochi),
      timezone: kochi,
      venue: 'Startup Village, Kochi',
      capacity: 30,
      status: 'PUBLISHED',
    },
  });

  const london = await prisma.event.create({
    data: {
      organizerId: rahul.id,
      title: 'London AI Breakfast',
      description: 'Coffee and a panel on shipping AI features responsibly.',
      startsAt: at(9, '08:30', 'Europe/London'),
      timezone: 'Europe/London',
      venue: 'Shoreditch, London',
      capacity: 20,
      status: 'PUBLISHED',
    },
  });

  await prisma.event.create({
    data: {
      organizerId: rahul.id,
      title: 'Startup Pitch Night',
      description: 'Ten early-stage founders, five minutes each, live feedback from investors.',
      startsAt: at(21, '19:00', 'America/New_York'),
      timezone: 'America/New_York',
      venue: 'WeWork, 115 W 18th St, New York',
      capacity: 100,
      status: 'PUBLISHED',
    },
  });

  await prisma.registration.createMany({
    data: [
      { eventId: meetup.id, userId: priya.id },
      { eventId: meetup.id, userId: arjun.id },
      { eventId: workshop.id, userId: priya.id },
      { eventId: workshop.id, userId: arjun.id },
      { eventId: past.id, userId: meera.id },
      { eventId: london.id, userId: meera.id },
      // A canceled registration, to show it is kept but clearly marked.
      {
        eventId: london.id,
        userId: priya.id,
        status: 'CANCELED',
        canceledAt: new Date(),
      },
    ],
  });

  console.info(`Seeded 5 users (password for all: ${DEMO_PASSWORD}), 7 events, 7 registrations.`);
}

main()
  .catch((err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
