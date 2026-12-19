import 'dotenv/config';

/**
 * The database tests run against. Safety guard: tests TRUNCATE every table, so we refuse to
 * run unless the database name clearly says it is a test database.
 */
export function getTestDatabaseUrl(): string {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) {
    throw new Error('TEST_DATABASE_URL is not set. Copy .env.example to apps/api/.env.');
  }
  const dbName = new URL(url).pathname.slice(1);
  if (!dbName.includes('test')) {
    throw new Error(`Refusing to run tests against "${dbName}": name must contain "test".`);
  }
  return url;
}
