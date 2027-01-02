import type { RequestHandler } from "express";

import { createLogger } from "@algohire/logger";

import { env } from "../config/env.js";

import type { SessionService } from "../modules/auth/session.service.js";

export type AuthIdentity = NonNullable<Awaited<ReturnType<SessionService["authenticate"]>>>;

declare module "express-serve-static-core" {
  interface Request {
    auth?: AuthIdentity;
  }
}

const logger = createLogger("algohire-auth-middleware", env.NODE_ENV);

export function createAuthMiddleware(sessionService: SessionService): RequestHandler {
  return async (req, res, next) => {
    res.setHeader("Cache-Control", "no-store");

    const authorization = req.get("Authorization");

    const match = /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/i.exec(
      authorization ?? "",
    );

    const accessToken = match?.[1];

    if (!accessToken) {
      res.setHeader("WWW-Authenticate", 'Bearer realm="algohire"');

      res.status(401).json({
        success: false,
        message: "Authentication required",
      });

      return;
    }

    try {
      const identity = await sessionService.authenticate(accessToken);

      if (!identity) {
        res.setHeader("WWW-Authenticate", 'Bearer realm="algohire", error="invalid_token"');

        res.status(401).json({
          success: false,
          message: "Invalid or expired session",
        });

        return;
      }

      req.auth = identity;
    } catch {
      logger.error("Session validation unavailable");

      res.status(503).json({
        success: false,
        message: "Authentication service unavailable",
      });

      return;
    }

    next();
  };
}
