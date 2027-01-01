import { createLogger } from "@algohire/logger";

import { createApp } from "./app.js";
import { env } from "./config/env.js";

import { prisma, connectDatabase, disconnectDatabase } from "./database/client.js";

import { redis, connectRedis, disconnectRedis } from "./config/redis.js";

import { createReadinessProbe } from "./modules/health/readiness.service.js";

const logger = createLogger("algohire-api", env.NODE_ENV);

const readinessProbe = createReadinessProbe({
  postgres: async () => {
    await prisma.$queryRaw`SELECT 1`;
  },

  redis: async () => {
    if (redis.status !== "ready") {
      throw new Error("Redis unavailable");
    }

    const response = await redis.ping();

    if (response !== "PONG") {
      throw new Error("Redis check failed");
    }
  },
});

const app = createApp(readinessProbe);

async function closeResources(): Promise<void> {
  const results = await Promise.allSettled([disconnectDatabase(), disconnectRedis()]);

  if (results.some((result) => result.status === "rejected")) {
    logger.error("One or more resources failed to disconnect");

    process.exitCode = 1;
    return;
  }

  logger.info("PostgreSQL and Redis disconnected");
}

async function start(): Promise<void> {
  await connectDatabase();

  logger.info("PostgreSQL connection established");

  await connectRedis();

  logger.info("Redis connection established");

  const server = app.listen(
    env.PORT,
    env.HOST,

    () => {
      logger.info(
        {
          host: env.HOST,
          port: env.PORT,
          environment: env.NODE_ENV,
        },
        "AlgoHire API started",
      );
    },
  );

  server.on("error", (error) => {
    logger.error({ err: error }, "Server error");

    process.exitCode = 1;

    void closeResources();
  });

  let shuttingDown = false;

  function shutdown(signal: string): void {
    if (shuttingDown) {
      return;
    }

    shuttingDown = true;

    logger.info({ signal }, "Shutting down API server");

    server.close((error) => {
      if (error) {
        logger.error({ err: error }, "Server shutdown failed");

        process.exitCode = 1;
      }

      void closeResources();
    });
  }

  process.once("SIGINT", () => {
    shutdown("SIGINT");
  });

  process.once("SIGTERM", () => {
    shutdown("SIGTERM");
  });
}

void start().catch(async () => {
  logger.error("API startup failed. Check infrastructure availability.");

  process.exitCode = 1;

  await closeResources();
});
