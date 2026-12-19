#!/usr/bin/env node
// Claude Code PreToolUse guardrail.
// Reads the pending tool call from stdin and blocks unsafe actions by exiting with code 2.
// The message on stderr is shown to the agent so it can correct course.
import { readFileSync } from 'node:fs';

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
  if (
    (tool !== 'Read' && /prisma\/migrations\/.+\/migration\.sql$/.test(path)) ||
    (tool !== 'Read' && /\.github\/workflows\//.test(path) && process.env.ALLOW_CI_EDIT !== '1')
  ) {
    block(
      'existing migrations and CI workflows are protected. Create a new migration, or ask the user to change CI.',
    );
  }
}

process.exit(0);
