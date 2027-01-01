import { test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";

import { healthResponseSchema, readinessResponseSchema } from "@algohire/contracts";

import { createApp } from "../../src/app.js";

import { createReadinessProbe } from "../../src/modules/health/readiness.service.js";

const healthyCheck = (): Promise<void> => Promise.resolve();

const failedCheck = (): Promise<void> => Promise.reject(new Error("Dependency unavailable"));

const healthyApp = createApp(
  createReadinessProbe({
    postgres: healthyCheck,
    redis: healthyCheck,
  }),
);

test("GET /api/health returns HTTP 200", async () => {
  const response = await request(healthyApp).get("/api/health");

  assert.equal(response.status, 200);

  const result = healthResponseSchema.safeParse(response.body);

  assert.equal(result.success, true);
});

test("unknown route returns HTTP 404", async () => {
  const response = await request(healthyApp).get("/api/unknown-route");

  assert.equal(response.status, 404);

  assert.deepEqual(response.body, {
    success: false,
    message: "Route not found",
  });
});

test("readiness returns HTTP 200 when services are healthy", async () => {
  const response = await request(healthyApp).get("/api/ready");

  assert.equal(response.status, 200);

  const result = readinessResponseSchema.parse(response.body);

  assert.equal(result.status, "ready");
  assert.equal(result.checks.postgres, "up");
  assert.equal(result.checks.redis, "up");
});

test("readiness returns HTTP 503 when PostgreSQL fails", async () => {
  const app = createApp(
    createReadinessProbe({
      postgres: failedCheck,
      redis: healthyCheck,
    }),
  );

  const response = await request(app).get("/api/ready");

  assert.equal(response.status, 503);

  const result = readinessResponseSchema.parse(response.body);

  assert.equal(result.checks.postgres, "down");
  assert.equal(result.checks.redis, "up");
});

test("readiness returns HTTP 503 when Redis fails", async () => {
  const app = createApp(
    createReadinessProbe({
      postgres: healthyCheck,
      redis: failedCheck,
    }),
  );

  const response = await request(app).get("/api/ready");

  assert.equal(response.status, 503);

  const result = readinessResponseSchema.parse(response.body);

  assert.equal(result.checks.postgres, "up");
  assert.equal(result.checks.redis, "down");
});

test("readiness returns HTTP 503 when a check times out", async () => {
  const pendingCheck = (): Promise<void> =>
    new Promise<void>(() => {
      // Intentionally pending to test timeout handling.
    });

  const app = createApp(
    createReadinessProbe(
      {
        postgres: pendingCheck,
        redis: healthyCheck,
      },
      25,
    ),
  );

  const response = await request(app).get("/api/ready");

  assert.equal(response.status, 503);

  const result = readinessResponseSchema.parse(response.body);

  assert.equal(result.checks.postgres, "down");
  assert.equal(result.checks.redis, "up");
});
