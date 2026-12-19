// Validation schemas, types and error codes shared by the API and the web app.
// Keeping them in one place means the frontend and backend enforce the same rules.
export * from './error-codes.js';
export * from './types.js';
export * from './schemas/common.js';
export * from './schemas/roles.js';
export * from './schemas/auth.js';
export * from './schemas/event.js';
export * from './schemas/registration.js';
