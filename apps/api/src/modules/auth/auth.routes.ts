import { Router } from "express";

import type { CookieOptions, RequestHandler } from "express";
import type { SessionService } from "./session.service.js";
import cookieParser from "cookie-parser";
import { z } from "zod";
import { createAuthMiddleware } from "../../middleware/auth.middleware.js";

import { requirePlatformRoles } from "../../middleware/rbac.middleware.js";
import { createLogger } from "@algohire/logger";

import { env } from "../../config/env.js";

import { registerSchema, loginSchema } from "./auth.schema.js";

import type { AuthService } from "./auth.service.js";
import type { LoginService } from "./login.service.js";
import type { RefreshService } from "./refresh.service.js";

const logger = createLogger("algohire-auth", env.NODE_ENV);

const REFRESH_COOKIE = "algohire_refresh";

const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "strict",
  path: "/api/auth",
};

const refreshCookieSchema = z.object({
  algohire_refresh: z.string().regex(/^[a-f0-9]{64}$/),
});

const requireAuthRequest: RequestHandler = (req, res, next) => {
  res.setHeader("Cache-Control", "no-store");

  if (req.get("X-AlgoHire-Request") !== "1") {
    res.status(403).json({
      success: false,
      message: "Invalid authentication request",
    });

    return;
  }

  next();
};

export function createAuthRouter(
  authService: AuthService,
  loginService: LoginService,
  refreshService: RefreshService,
  sessionService: SessionService,
): Router {
  const router = Router();
  const requireAuth = createAuthMiddleware(sessionService);

  router.post("/register", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");

    const result = registerSchema.safeParse(req.body);

    if (!result.success) {
      res.status(400).json({
        success: false,
        message: "Invalid registration details",
      });

      return;
    }

    try {
      await authService.register(result.data);

      res.status(202).json({
        success: true,
        message: "Registration request accepted",
      });
    } catch {
      logger.error("Registration processing failed");

      res.status(500).json({
        success: false,
        message: "Unable to process registration",
      });
    }
  });

  router.post("/login", requireAuthRequest, async (req, res) => {
    const result = loginSchema.safeParse(req.body);

    if (!result.success) {
      res.status(400).json({
        success: false,
        message: "Invalid login details",
      });

      return;
    }

    try {
      const loginResult = await loginService.login(result.data);

      if (!loginResult) {
        res.status(401).json({
          success: false,
          message: "Invalid email or password",
        });

        return;
      }

      res.cookie(REFRESH_COOKIE, loginResult.refreshToken, {
        ...cookieOptions,
        expires: loginResult.refreshExpiresAt,
      });

      res.status(200).json({
        success: true,
        accessToken: loginResult.accessToken,
        tokenType: loginResult.tokenType,
        expiresIn: loginResult.expiresIn,
      });
    } catch {
      logger.error("Login processing failed");

      res.status(500).json({
        success: false,
        message: "Unable to process login",
      });
    }
  });

  router.post(
    "/refresh",
    requireAuthRequest,
    cookieParser(),

    async (req, res) => {
      const cookies = refreshCookieSchema.safeParse(req.cookies);

      if (!cookies.success) {
        res.clearCookie(REFRESH_COOKIE, cookieOptions);

        res.status(401).json({
          success: false,
          message: "Authentication required",
        });

        return;
      }

      try {
        const result = await refreshService.refresh(cookies.data.algohire_refresh);

        if (!result) {
          res.clearCookie(REFRESH_COOKIE, cookieOptions);

          res.status(401).json({
            success: false,
            message: "Authentication required",
          });

          return;
        }

        res.cookie(REFRESH_COOKIE, result.refreshToken, {
          ...cookieOptions,
          expires: result.refreshExpiresAt,
        });

        res.status(200).json({
          success: true,
          accessToken: result.accessToken,
          tokenType: result.tokenType,
          expiresIn: result.expiresIn,
        });
      } catch {
        logger.error("Refresh processing failed");

        res.status(500).json({
          success: false,
          message: "Unable to refresh session",
        });
      }
    },
  );
  router.post(
    "/logout",
    requireAuthRequest,
    cookieParser(),

    async (req, res) => {
      const cookies = refreshCookieSchema.safeParse(req.cookies);

      try {
        if (cookies.success) {
          await sessionService.revokeByRefreshToken(cookies.data.algohire_refresh);
        }

        res.clearCookie(REFRESH_COOKIE, cookieOptions);

        res.status(204).end();
      } catch {
        logger.error("Logout processing failed");

        res.status(500).json({
          success: false,
          message: "Unable to process logout",
        });
      }
    },
  );
  router.get("/me", requireAuth, (req, res) => {
    if (!req.auth) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });

      return;
    }

    res.status(200).json({
      success: true,
      user: req.auth.user,
    });
  });

  router.get(
    "/admin-access",
    requireAuth,
    requirePlatformRoles("ADMIN"),

    (_req, res) => {
      res.status(200).json({
        success: true,
        message: "Administrator access granted",
      });
    },
  );
  return router;
}
