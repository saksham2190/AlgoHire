import express from "express";
import { createRouter } from "./routes.js";

import type { ReadinessProbe } from "./modules/health/readiness.service.js";

export function createApp(readinessProbe: ReadinessProbe) {
  const app = express();

  app.disable("x-powered-by");

  app.use(express.json({ limit: "1mb" }));

  app.use("/api", createRouter(readinessProbe));

  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      message: "Route not found",
    });
  });

  return app;
}
