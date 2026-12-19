import 'dotenv/config';
import { z } from 'zod';

// Validate environment variables once at startup, so a missing or weak setting fails loudly
// instead of causing confusing errors later.
const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters'),
  WEB_ORIGIN: z.string().default('http://localhost:5173'),
});

const parsed = EnvSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', z.flattenError(parsed.error).fieldErrors);
  throw new Error('Invalid environment configuration. See apps/api/.env and .env.example.');
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === 'production';
