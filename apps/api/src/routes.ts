import { Router } from "express";

import { createHealthRouter } from "./modules/health/health.routes.js";

import type { ReadinessProbe } from "./modules/health/readiness.service.js";

export function createRouter(readinessProbe: ReadinessProbe) {
  const router = Router();

  router.use(createHealthRouter(readinessProbe));

  return router;
}
