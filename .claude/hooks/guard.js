#!/usr/bin/env node
// Claude Code PreToolUse guardrail.
// Reads the pending tool call from stdin and blocks unsafe actions by exiting with code 2.
// The message on stderr is shown to the agent so it can correct course.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';

const input = JSON.parse(readFileSync(0, 'utf8'));
const tool = input.tool_name;
const args = input.tool_input ?? {};

function block(reason) {
  console.error(`Blocked by project guardrail: ${reason}`);
  process.exit(2);
}

if (tool === 'Bash') {
  const cmd = String(args.command ?? '');
  if (/\bgit\b.*--no-verify\b/.test(cmd)) {
    block('skipping git hooks (--no-verify) is not allowed. Fix the failing check instead.');
  }
  if (/\bgit\s+push\b.*(--force\b|-f\b)/.test(cmd)) {
    block('force-pushing is not allowed.');
  }
  if (/\brm\s+-[a-z]*r[a-z]*f|\brm\s+-[a-z]*f[a-z]*r/.test(cmd)) {
    block('recursive force delete (rm -rf) is not allowed. Delete specific files instead.');
  }
  if (/\bprisma\s+migrate\s+reset\b/.test(cmd) && !/TEST_DATABASE_URL|event_app_test/.test(cmd)) {
    block('resetting the development database needs the user to run it themselves.');
  }
  if (/\bcat\b.*\.env(\s|$)|\bprintenv\b|\benv\s*$/.test(cmd)) {
    block('reading secret environment files or dumping environment variables is not allowed.');
  }
}

if (tool === 'Edit' || tool === 'Write' || tool === 'MultiEdit' || tool === 'Read') {
  const path = String(args.file_path ?? '');
  if (/(^|\/)\.env(\.[^/]*)?$/.test(path) && !path.endsWith('.env.example')) {
    block('agents must not read or edit .env files. Update .env.example instead.');
  }
  // A migration may be edited only while it is brand new (not yet committed), e.g. to add raw
  // SQL that Prisma's schema language cannot express. Once committed, it is history: other
  // databases may already have applied it, so changes must go in a new migration.
  if (
    tool !== 'Read' &&
    /prisma\/migrations\/.+\/migration\.sql$/.test(path) &&
    isTrackedByGit(path)
  ) {
    block('committed migrations are protected. Change schema.prisma and create a new migration.');
  }
  if (tool !== 'Read' && /\.github\/workflows\//.test(path)) {
    block('CI workflows are protected. Ask the user to change CI.');
  }
}

function isTrackedByGit(file) {
  if (!existsSync(file)) return false;
  try {
    execFileSync('git', ['ls-files', '--error-unmatch', file], {
      cwd: dirname(file),
      stdio: 'ignore',
    });
    return true;
  } catch {
    return false;
  }
}

process.exit(0);
