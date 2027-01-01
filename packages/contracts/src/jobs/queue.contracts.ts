import { z } from "zod";

export const QUEUE_NAMES = {
  AI: "algohire-ai",
  CODE_RUNNER: "algohire-code-runner",
} as const;

export const QUEUE_HEALTH_JOB = "system-health-check";

export const queueHealthJobSchema = z.object({
  requestId: z.uuid(),
  requestedAt: z.iso.datetime(),
});

export const queueHealthResultSchema = z.object({
  requestId: z.uuid(),

  worker: z.enum(["ai-worker", "code-runner"]),

  nodeVersion: z.string(),

  checkedAt: z.iso.datetime(),
});

export type QueueHealthJob = z.infer<typeof queueHealthJobSchema>;

export type QueueHealthResult = z.infer<typeof queueHealthResultSchema>;
