import { z } from 'zod';

const email = z.string().trim().min(1, 'Email is required').email('Enter a valid email');
const newPassword = z
  .string()
  .min(8, 'At least 8 characters')
  .regex(/[A-Za-z]/, 'Include a letter')
  .regex(/\d/, 'Include a number');

export const loginSchema = z.object({ email, password: z.string().min(1, 'Password is required') });

export const registerSchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required').max(80),
    email,
    password: newPassword,
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, {
    path: ['confirm'],
    message: 'Passwords do not match',
  });

export const forgotSchema = z.object({ email });

export const resetSchema = z
  .object({ newPassword, confirm: z.string() })
  .refine((v) => v.newPassword === v.confirm, {
    path: ['confirm'],
    message: 'Passwords do not match',
  });

export const profileSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(80),
  jobTitle: z.string().trim().max(80),
  timezone: z.string().min(1, 'Pick a timezone'),
  avatarUrl: z.union([z.literal(''), z.string().url('Enter a valid URL')]),
});

export const changePasswordSchema = z
  .object({ currentPassword: z.string().min(1, 'Required'), newPassword, confirm: z.string() })
  .refine((v) => v.newPassword === v.confirm, {
    path: ['confirm'],
    message: 'Passwords do not match',
  });

export type LoginForm = z.infer<typeof loginSchema>;
export type RegisterForm = z.infer<typeof registerSchema>;
export type ForgotForm = z.infer<typeof forgotSchema>;
export type ResetForm = z.infer<typeof resetSchema>;
export type ProfileForm = z.infer<typeof profileSchema>;
export type ChangePasswordForm = z.infer<typeof changePasswordSchema>;
