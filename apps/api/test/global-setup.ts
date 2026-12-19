import { execFileSync } from 'node:child_process';
import { getTestDatabaseUrl } from './test-db-url.js';

export default function setup() {
  execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
    env: { ...process.env, DATABASE_URL: getTestDatabaseUrl() },
    stdio: 'ignore',
  });
}
