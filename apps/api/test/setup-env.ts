import { getTestDatabaseUrl } from './test-db-url.js';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = getTestDatabaseUrl();
