import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';
import { env } from '../config/env.js';

// One shared client (and connection pool) for the whole process.
//
// `timezone=UTC` on every connection: the pg adapter sends timestamps without a zone, so
// PostgreSQL would read them in the server's local zone. On a server set to IST that silently
// shifted every event time by 5h30. Forcing UTC makes stored times independent of the machine.
export const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: env.DATABASE_URL, options: '-c timezone=UTC' }),
});
