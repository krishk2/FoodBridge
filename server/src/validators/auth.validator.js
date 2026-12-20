import { z } from 'zod';

export const registerSchema = z.object({
  orgName: z.string().trim().min(2),
  email: z.string().trim().email(),
  password: z.string().min(8),
  role: z.enum(['donor', 'recipient']),
  city: z.string().trim().min(2),
  address: z.string().trim().min(3),
  phone: z.string().trim().min(5),
});

export const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

export const googleAuthSchema = z.object({
  idToken: z.string().min(10),
  role: z.enum(['donor', 'recipient']).optional(),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email(),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(16),
  password: z.string().min(8),
});

export const verifyEmailSchema = z.object({
  token: z.string().trim().min(16),
});
