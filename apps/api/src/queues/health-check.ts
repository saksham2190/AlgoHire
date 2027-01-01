import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { Queue } from "bullmq";

import { createLogger } from "@algohire/logger";
import { createQueueConnection } from "@algohire/config";

import { QUEUE_NAMES, QUEUE_HEALTH_JOB, queueHealthResultSchema } from "@algohire/contracts";

import type { QueueHealthJob, QueueHealthResult } from "@algohire/contracts";

import { env } from "../config/env.js";

const logger = createLogger("algohire-queue-check", env.NODE_ENV);

async function checkQueue(
  queueName: string,
  expectedWorker: QueueHealthResult["worker"],
): Promise<void> {
  const queue = new Queue<QueueHealthJob, QueueHealthResult>(queueName, {
    connection: createQueueConnection(env.REDIS_URL, "producer"),
  });

  queue.on("error", () => {
    logger.warn({ queue: queueName }, "Queue connection error");
  });

  try {
    await queue.waitUntilReady();

    const requestId = randomUUID();

    const job = await queue.add(
      QUEUE_HEALTH_JOB,
      {
        requestId,
        requestedAt: new Date().toISOString(),
      },
      {
        attempts: 1,

        removeOnComplete: {
          age: 3600,
          count: 100,
        },

        removeOnFail: {
          age: 86400,
          count: 100,
        },
      },
    );

    if (!job.id) {
      throw new Error("Job ID missing");
    }

    const jobId = job.id;

    logger.info({ jobId, queue: queueName }, "Job submitted");

    const deadline = Date.now() + 15000;

    while (Date.now() < deadline) {
      const currentJob = await queue.getJob(jobId);

      if (currentJob) {
        const state = await currentJob.getState();

        if (state === "failed") {
          throw new Error("Job failed");
        }

        if (state === "completed") {
          const result = queueHealthResultSchema.parse(currentJob.returnvalue);

          if (result.requestId !== requestId || result.worker !== expectedWorker) {
            throw new Error("Unexpected job result");
          }

          logger.info(
            {
              queue: queueName,
              jobId,
              result,
            },
            "Queue diagnostic passed",
          );

          return;
        }
      }

      await delay(250);
    }

    throw new Error("Job timed out");
  } finally {
    await queue.close();
  }
}

async function main(): Promise<void> {
  await checkQueue(QUEUE_NAMES.AI, "ai-worker");

  await checkQueue(QUEUE_NAMES.CODE_RUNNER, "code-runner");

  logger.info("All queue diagnostics passed");
}

void main().catch(() => {
  logger.error("Queue diagnostic failed. Check Redis and worker status.");

  process.exitCode = 1;
});
