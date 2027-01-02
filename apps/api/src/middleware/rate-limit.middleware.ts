import { createHash } from "node:crypto";
import { isIP } from "node:net";
import { Router } from "express";
import type { RequestHandler } from "express";
import { ipKeyGenerator } from "express-rate-limit";
import type { Redis } from "ioredis";

interface RateLimitOptions {
  scope: string;
  limit: number;
  windowMs: number;
}

const RATE_LIMIT_SCRIPT = `
  local count = redis.call("INCR", KEYS[1])

  if count == 1 then
    redis.call("PEXPIRE", KEYS[1], ARGV[1])
  end

  local ttl = redis.call("PTTL", KEYS[1])

  if ttl < 0 then
    redis.call("PEXPIRE", KEYS[1], ARGV[1])
    ttl = tonumber(ARGV[1])
  end

  return {count, ttl}
`;

export function createRedisRateLimiter(
  redis: Pick<Redis, "eval">,
  options: RateLimitOptions,
): RequestHandler {
  return async (req, res, next) => {
    try {
      let ip = req.ip ?? req.socket.remoteAddress;

      if (!ip) {
        throw new Error("Client IP unavailable");
      }

      if (ip.startsWith("::ffff:") && isIP(ip.slice(7)) === 4) {
        ip = ip.slice(7);
      }

      const normalizedIp = ipKeyGenerator(ip, 56);

      const identifier = createHash("sha256").update(normalizedIp).digest("hex");

      const key = `algohire:rate-limit:v1:${options.scope}:${identifier}`;

      const result: unknown = await redis.eval(RATE_LIMIT_SCRIPT, 1, key, String(options.windowMs));

      if (!Array.isArray(result) || result.length !== 2) {
        throw new Error("Invalid Redis response");
      }

      const count: unknown = result[0];
      const ttl: unknown = result[1];

      if (
        typeof count !== "number" ||
        typeof ttl !== "number" ||
        !Number.isSafeInteger(count) ||
        !Number.isSafeInteger(ttl) ||
        count < 1 ||
        ttl < 0
      ) {
        throw new Error("Invalid rate limit result");
      }

      if (count > options.limit) {
        res.setHeader("Retry-After", String(Math.max(1, Math.ceil(ttl / 1000))));

        res.setHeader("Cache-Control", "no-store");

        res.status(429).json({
          success: false,
          message: "Too many requests. Please try again later.",
        });

        return;
      }
    } catch {
      res.setHeader("Cache-Control", "no-store");

      res.status(503).json({
        success: false,
        message: "Service temporarily unavailable",
      });

      return;
    }

    next();
  };
}

export function createRateLimitRouter(redis: Pick<Redis, "eval">): Router {
  const router = Router();

  const generalLimiter = createRedisRateLimiter(redis, {
    scope: "general",
    limit: 300,
    windowMs: 60_000,
  });

  router.use((req, res, next) => {
    if (
      (req.method === "GET" || req.method === "HEAD") &&
      (req.path === "/health" || req.path === "/ready")
    ) {
      next();
      return;
    }

    return generalLimiter(req, res, next);
  });

  router.post(
    "/auth/login",
    createRedisRateLimiter(redis, {
      scope: "login",
      limit: 10,
      windowMs: 15 * 60_000,
    }),
  );

  router.post(
    "/auth/register",
    createRedisRateLimiter(redis, {
      scope: "register",
      limit: 5,
      windowMs: 15 * 60_000,
    }),
  );

  router.post(
    "/auth/refresh",
    createRedisRateLimiter(redis, {
      scope: "refresh",
      limit: 30,
      windowMs: 60_000,
    }),
  );

  router.post(
    "/organizations",
    createRedisRateLimiter(redis, {
      scope: "organization-create",
      limit: 10,
      windowMs: 60 * 60_000,
    }),
  );

  router.post(
    ["/organizations/:organizationId/invitations", "/organizations/invitations/accept"],
    createRedisRateLimiter(redis, {
      scope: "invitations",
      limit: 30,
      windowMs: 60 * 60_000,
    }),
  );

  return router;
}
