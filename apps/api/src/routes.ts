import { Router } from "express";

import { createHealthRouter } from "./modules/health/health.routes.js";

import type { ReadinessProbe } from "./modules/health/readiness.service.js";

export function createRouter(
  readinessProbe: ReadinessProbe,
  authRouter?: Router,
  organizationRouter?: Router,
): Router {
  const router = Router();

  router.use(createHealthRouter(readinessProbe));

  if (authRouter) {
    router.use("/auth", authRouter);
  }

  if (organizationRouter) {
    router.use("/organizations", organizationRouter);
  }

  return router;
}
