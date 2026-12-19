import { prisma } from '../../src/lib/prisma.js';

/** Empties every table. Call in beforeEach so each test starts from a known state. */
export async function resetDb() {
  await prisma.$executeRaw`TRUNCATE TABLE registrations, events, users RESTART IDENTITY CASCADE`;
}

export { prisma };
