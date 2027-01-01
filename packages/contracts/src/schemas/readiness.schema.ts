import { z } from "zod";

export const dependencyStatusSchema = z.enum(["up", "down"]);

export const readinessResponseSchema = z.object({
  status: z.enum(["ready", "not_ready"]),

  checks: z.object({
    postgres: dependencyStatusSchema,
    redis: dependencyStatusSchema,
  }),

  timestamp: z.iso.datetime(),
});

export type DependencyStatus = z.infer<typeof dependencyStatusSchema>;

export type ReadinessResponse = z.infer<typeof readinessResponseSchema>;
