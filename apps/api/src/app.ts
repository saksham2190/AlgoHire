import express from "express";
import type { Router } from "express";

import helmet from "helmet";

import { createRouter } from "./routes.js";
import { env } from "./config/env.js";

import { errorMiddleware } from "./middleware/error.middleware.js";

import type { ReadinessProbe } from "./modules/health/readiness.service.js";

export function createApp(
  readinessProbe: ReadinessProbe,
  authRouter?: Router,
  organizationRouter?: Router,
  securityRouter?: Router,
) {
  const app = express();

  app.disable("x-powered-by");

  app.set("trust proxy", false);

  app.use(
    helmet({
      strictTransportSecurity:
        env.NODE_ENV === "production"
          ? {
              maxAge: 31536000,
              includeSubDomains: false,
            }
          : false,
    }),
  );

  if (securityRouter) {
    app.use("/api", securityRouter);
  }

  app.use(
    express.json({
      limit: "1mb",
      strict: true,
      inflate: false,
    }),
  );

  app.use("/api", createRouter(readinessProbe, authRouter, organizationRouter));

  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      message: "Route not found",
    });
  });

  app.use(errorMiddleware);

  return app;
}
