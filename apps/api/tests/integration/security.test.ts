import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { once } from "node:events";

import { Router } from "express";

import { createApp } from "../../src/app.js";

import { redis, connectRedis, disconnectRedis } from "../../src/config/redis.js";

import { createRedisRateLimiter } from "../../src/middleware/rate-limit.middleware.js";

test("API security headers, rate limiting and safe errors", async () => {
  await connectRedis();

  const authRouter = Router();
  const securityRouter = Router();

  const options = {
    scope: `security-test-${randomUUID()}`,
    limit: 2,
    windowMs: 60_000,
  };

  securityRouter.get("/auth/limited-a", createRedisRateLimiter(redis, options));

  securityRouter.get("/auth/limited-b", createRedisRateLimiter(redis, options));

  authRouter.get(["/limited-a", "/limited-b"], (_req, res) => {
    res.status(200).json({
      success: true,
    });
  });

  authRouter.post("/json", (_req, res) => {
    res.status(200).json({
      success: true,
    });
  });

  const app = createApp(
    async () => {
      throw new Error("Readiness probe not required");
    },
    authRouter,
    undefined,
    securityRouter,
  );

  const server = app.listen(0, "127.0.0.1");

  try {
    await once(server, "listening");

    const address = server.address();

    assert.ok(address && typeof address !== "string");

    const baseUrl = `http://127.0.0.1:${address.port}/api/auth`;

    const first = await fetch(`${baseUrl}/limited-a`);

    assert.equal(first.status, 200);

    assert.equal(first.headers.get("x-content-type-options"), "nosniff");

    assert.equal(first.headers.get("x-powered-by"), null);

    await first.text();

    const second = await fetch(`${baseUrl}/limited-b`);

    assert.equal(second.status, 200);

    await second.text();

    const third = await fetch(`${baseUrl}/limited-a`);

    assert.equal(third.status, 429);

    assert.ok(Number(third.headers.get("retry-after")) > 0);

    assert.deepEqual(await third.json(), {
      success: false,
      message: "Too many requests. Please try again later.",
    });

    const invalidJson = await fetch(`${baseUrl}/json`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: "{",
    });

    assert.equal(invalidJson.status, 400);

    assert.deepEqual(await invalidJson.json(), {
      success: false,
      message: "Invalid request body",
    });

    const oversized = await fetch(`${baseUrl}/json`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        data: "x".repeat(1024 * 1024 + 1),
      }),
    });

    assert.equal(oversized.status, 413);

    assert.deepEqual(await oversized.json(), {
      success: false,
      message: "Request body too large",
    });
  } finally {
    server.closeAllConnections();

    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve();
      });
    }).finally(() => disconnectRedis());
  }
});
