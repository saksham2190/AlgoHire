import { Redis } from "ioredis";
import { createLogger } from "@algohire/logger";
import { env } from "./env.js";

const logger = createLogger("algohire-api:redis", env.NODE_ENV);

const redisUrl = env.REDIS_URL;

if (!redisUrl) {
  throw new Error("REDIS_URL is required");
}

if (!/^rediss?:\/\//i.test(redisUrl)) {
  throw new Error("Invalid Redis URL");
}

export const redis = new Redis(redisUrl, {
  lazyConnect: true,

  maxRetriesPerRequest: 1,

  enableOfflineQueue: false,

  connectTimeout: 5000,

  commandTimeout: 5000,

  retryStrategy(attempt) {
    return Math.min(attempt * 100, 2000);
  },
});

redis.on("error", () => {
  logger.warn("Redis connection error");
});

export async function connectRedis(): Promise<void> {
  await redis.connect();

  const response = await redis.ping();

  if (response !== "PONG") {
    throw new Error("Redis connectivity check failed");
  }
}

export async function disconnectRedis(): Promise<void> {
  try {
    if (redis.status === "ready") {
      await redis.quit();
    }
  } finally {
    redis.disconnect();
  }
}
