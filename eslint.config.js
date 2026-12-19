// @ts-check
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';
import prettier from 'eslint-config-prettier';

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/coverage/**',
      'apps/api/prisma/migrations/**',
      'apps/api/src/generated/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/no-explicit-any': 'error',
      'no-console': ['warn', { allow: ['warn', 'error', 'info', 'table'] }],
      eqeqeq: ['error', 'always'],
    },
  },
  // Backend: Node globals + guardrails against unsafe database access.
  {
    files: ['apps/api/**/*.ts'],
    languageOptions: { globals: globals.node },
    rules: {
      'no-restricted-properties': [
        'error',
        {
          property: '$queryRawUnsafe',
          message:
            'Unsafe raw SQL is banned (SQL injection risk). Use the $queryRaw tagged template.',
        },
        {
          property: '$executeRawUnsafe',
          message:
            'Unsafe raw SQL is banned (SQL injection risk). Use the $executeRaw tagged template.',
        },
      ],
    },
  },
  // Frontend: browser globals.
  {
    files: ['apps/web/**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
  },
  // Config files and repo scripts (including the Claude Code guard hook) run in Node.
  {
    files: [
      '**/*.config.{js,ts,mjs}',
      '.claude/**/*.js',
      'scripts/**/*.js',
      'apps/api/scripts/**/*.ts',
    ],
    languageOptions: { globals: globals.node },
  },
  prettier,
);
