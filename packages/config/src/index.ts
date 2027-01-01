import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { config as loadDotenv } from "dotenv";
import { z } from "zod";

const runtimeEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
});

const redisSchema = z.string().url().optional();

export const apiEnvSchema = runtimeEnvSchema.extend({
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),

  HOST: z.string().min(1).default("127.0.0.1"),

  DATABASE_URL: z.string().url().optional(),

  REDIS_URL: redisSchema,

  RAZORPAY_KEY_ID: z.string().min(1).optional(),

  RAZORPAY_KEY_SECRET: z.string().min(1).optional(),
});

export const aiWorkerEnvSchema = runtimeEnvSchema.extend({
  REDIS_URL: redisSchema,

  LLM_PROVIDER: z.string().min(1).optional(),

  LLM_API_KEY: z.string().min(1).optional(),

  LLM_MODEL: z.string().min(1).optional(),
});

export const codeRunnerEnvSchema = runtimeEnvSchema.extend({
  REDIS_URL: redisSchema,
});

export function loadEnvironment<T extends z.ZodType>(schema: T): z.output<T> {
  const envPath = resolve(process.cwd(), ".env");

  if (existsSync(envPath)) {
    const result = loadDotenv({
      path: envPath,
      quiet: true,
    });

    if (result.error) {
      throw new Error("Unable to load environment file");
    }
  }

  const parsed = schema.safeParse(process.env);

  if (!parsed.success) {
    const invalidFields = parsed.error.issues.map((issue) => issue.path.join(".")).join(", ");

    throw new Error(`Invalid environment configuration: ${invalidFields}`);
  }

  return parsed.data;
}
export { createQueueConnection } from "./queue-connection.js";
