import { Worker, UnrecoverableError } from "bullmq";

import { createLogger } from "@algohire/logger";
import { createQueueConnection } from "@algohire/config";

import { QUEUE_NAMES, QUEUE_HEALTH_JOB, queueHealthJobSchema } from "@algohire/contracts";

import type { QueueHealthJob, QueueHealthResult } from "@algohire/contracts";

import { env } from "./config/env.js";

const workerName = "code-runner";
const queueName = QUEUE_NAMES.CODE_RUNNER;

const logger = createLogger(`algohire-${workerName}`, env.NODE_ENV);

const worker = new Worker<QueueHealthJob, QueueHealthResult>(
  queueName,

  async (job) => {
    if (job.name !== QUEUE_HEALTH_JOB) {
      throw new UnrecoverableError("Unsupported job type");
    }

    const parsed = queueHealthJobSchema.safeParse(job.data);

    if (!parsed.success) {
      throw new UnrecoverableError("Invalid job payload");
    }

    logger.info(
      {
        jobId: job.id,
        requestId: parsed.data.requestId,
      },
      "Processing diagnostic job",
    );

    return {
      requestId: parsed.data.requestId,
      worker: workerName,
      nodeVersion: process.versions.node,
      checkedAt: new Date().toISOString(),
    };
  },

  {
    connection: createQueueConnection(env.REDIS_URL, "worker"),

    concurrency: 1,
  },
);

worker.on("ready", () => {
  logger.info({ queue: queueName }, "Worker connected and ready");
});

worker.on("completed", (job) => {
  logger.info({ jobId: job.id }, "Job completed successfully");
});

worker.on("failed", (job) => {
  logger.warn({ jobId: job?.id }, "Job failed");
});

worker.on("error", () => {
  logger.error("Worker connection or processing error");
});

let shuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;

  logger.info({ signal }, "Shutting down worker");

  try {
    await worker.close();

    logger.info("Worker stopped successfully");
  } catch {
    logger.error("Worker shutdown failed");

    process.exitCode = 1;
  }
}

process.once("SIGINT", () => {
  void shutdown("SIGINT");
});

process.once("SIGTERM", () => {
  void shutdown("SIGTERM");
});
