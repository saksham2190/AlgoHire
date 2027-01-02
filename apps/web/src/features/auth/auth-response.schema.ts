import { z } from "zod";

export const registrationResponseSchema = z.object({
  success: z.literal(true),
  message: z.string(),
});

export const tokenResponseSchema = z.object({
  success: z.literal(true),
  accessToken: z.string().min(1),
  tokenType: z.literal("Bearer"),
  expiresIn: z.number().int().positive(),
});

export const authUserSchema = z.object({
  id: z.string().min(1),

  email: z.string().email(),

  displayName: z.string().min(1),

  platformRole: z.enum(["USER", "ADMIN"]),
});

export const currentUserResponseSchema = z.object({
  success: z.literal(true),

  user: authUserSchema,
});

export type RegistrationResponse = z.infer<typeof registrationResponseSchema>;

export type TokenResponse = z.infer<typeof tokenResponseSchema>;

export type AuthUser = z.infer<typeof authUserSchema>;
