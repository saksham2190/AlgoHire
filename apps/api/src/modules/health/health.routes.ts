import { Router } from "express";
import type { HealthResponse } from "@algohire/contracts";
import type { ReadinessProbe } from "./readiness.service.js";

export function createHealthRouter(readinessProbe: ReadinessProbe) {
  const router = Router();

  router.get("/health", (_req, res) => {
    const response: HealthResponse = {
      status: "ok",
      service: "algohire-api",
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    };

    res.set("Cache-Control", "no-store").status(200).json(response);
  });

  router.get("/ready", async (_req, res) => {
    const response = await readinessProbe();

    const statusCode = response.status === "ready" ? 200 : 503;

    res.set("Cache-Control", "no-store").status(statusCode).json(response);
  });

  return router;
}
