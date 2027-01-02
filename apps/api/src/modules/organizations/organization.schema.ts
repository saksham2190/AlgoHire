import { z } from "zod";

export const createOrganizationSchema = z
  .object({
    name: z.string().trim().min(2).max(160),

    slug: z
      .string()
      .trim()
      .toLowerCase()
      .min(3)
      .max(100)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  })
  .strict();

export const paginationSchema = z
  .object({
    page: z.coerce.number().int().min(1).max(10000).default(1),

    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>;

export type PaginationInput = z.infer<typeof paginationSchema>;
