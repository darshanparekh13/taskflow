import { z } from 'zod';
import { SYSTEM_ROLES } from '@/types/api';

export const userFormSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(80),
  email: z.string().trim().min(1, 'Email is required').email('Enter a valid email'),
  role: z.enum(SYSTEM_ROLES),
  jobTitle: z.string().trim().max(80),
});

export type UserForm = z.infer<typeof userFormSchema>;
