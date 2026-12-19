import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    // Only migration commands need this. Read from apps/api/.env (see .env.example).
    url: process.env.DATABASE_URL ?? '',
  },
});
