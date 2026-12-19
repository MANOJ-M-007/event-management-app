import { z } from 'zod';
import { RoleSchema } from './roles.js';

const email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address'));

export const SignupSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email,
  // Length-only rule keeps the demo simple; production would add a breached-password check.
  password: z.string().min(8, 'Password must be at least 8 characters').max(72),
  role: RoleSchema,
});
export type SignupInput = z.infer<typeof SignupSchema>;

export const LoginSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password'),
});
export type LoginInput = z.infer<typeof LoginSchema>;

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: z.infer<typeof RoleSchema>;
}
