import { ErrorCode, type LoginInput, type PublicUser, type SignupInput } from '@event-app/shared';
import { Prisma } from '../generated/prisma/client.js';
import { AppError } from '../lib/app-error.js';
import { DUMMY_HASH, hashPassword, verifyPassword } from '../lib/password.js';
import { prisma } from '../lib/prisma.js';

const publicUserSelect = { id: true, name: true, email: true, role: true } as const;

export async function signup(input: SignupInput): Promise<PublicUser> {
  const passwordHash = await hashPassword(input.password);
  try {
    return await prisma.user.create({
      data: { name: input.name, email: input.email, passwordHash, role: input.role },
      select: publicUserSelect,
    });
  } catch (err) {
    // Rely on the unique index instead of "check then insert", which could race.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      throw new AppError(409, ErrorCode.EMAIL_TAKEN, 'An account with this email already exists', {
        email: 'This email is already registered',
      });
    }
    throw err;
  }
}

export async function login(input: LoginInput): Promise<PublicUser> {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  // Always run bcrypt, even for unknown emails, and return the same error for both cases,
  // so attackers cannot tell which emails have accounts.
  const valid = await verifyPassword(input.password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !valid) {
    throw new AppError(401, ErrorCode.INVALID_CREDENTIALS, 'Incorrect email or password');
  }
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

export function findUserById(id: string): Promise<PublicUser | null> {
  return prisma.user.findUnique({ where: { id }, select: publicUserSelect });
}
