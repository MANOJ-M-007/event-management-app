import bcrypt from 'bcryptjs';

const ROUNDS = 10;

export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, ROUNDS);
}

export function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

// Used when a login email does not exist, so the response takes about as long as a wrong
// password. This avoids revealing which emails are registered through response timing.
export const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', ROUNDS);
