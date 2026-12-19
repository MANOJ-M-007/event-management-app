import { z } from 'zod';

export const RoleSchema = z.enum(['ORGANIZER', 'ATTENDEE']);
export type Role = z.infer<typeof RoleSchema>;
