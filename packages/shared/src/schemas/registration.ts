import { z } from 'zod';

export const RegistrationStatusSchema = z.enum(['ACTIVE', 'CANCELED']);
export type RegistrationStatus = z.infer<typeof RegistrationStatusSchema>;

export const MyRegistrationsQuerySchema = z.object({
  scope: z.enum(['upcoming', 'past', 'all']).default('upcoming'),
});
export type MyRegistrationsQuery = z.infer<typeof MyRegistrationsQuerySchema>;
