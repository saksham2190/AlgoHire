import { z } from "zod";

const emailSchema = z.string().trim().toLowerCase().email("Enter a valid email address").max(254);

export const loginFormSchema = z
  .object({
    email: emailSchema,

    password: z.string().min(1, "Password is required").max(128),
  })
  .strict();

export const registerFormSchema = z
  .object({
    displayName: z.string().trim().min(2, "Name must contain at least 2 characters").max(120),

    email: emailSchema,

    password: z.string().min(15, "Password must contain at least 15 characters").max(128),
  })
  .strict();

export type LoginFormInput = z.infer<typeof loginFormSchema>;

export type RegisterFormInput = z.infer<typeof registerFormSchema>;
