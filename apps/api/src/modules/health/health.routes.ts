import { Router } from "express";
import type { HealthResponse } from "@algohire/contracts";

const healthRouter = Router();

healthRouter.get("/health", (_req, res) => {
  const response: HealthResponse = {
    status: "ok",
    service: "algohire-api",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  };

  res.status(200).json(response);
});

export default healthRouter;
