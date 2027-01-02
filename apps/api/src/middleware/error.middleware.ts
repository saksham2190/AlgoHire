import type { ErrorRequestHandler } from "express";

import { createLogger } from "@algohire/logger";

import { env } from "../config/env.js";

const logger = createLogger("algohire-api-errors", env.NODE_ENV);

export const errorMiddleware: ErrorRequestHandler = (error: unknown, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  res.setHeader("Cache-Control", "no-store");

  const errorType =
    typeof error === "object" && error !== null && "type" in error ? error.type : undefined;

  if (
    errorType === "entity.parse.failed" ||
    errorType === "request.size.invalid" ||
    errorType === "request.aborted"
  ) {
    res.status(400).json({
      success: false,
      message: "Invalid request body",
    });

    return;
  }

  if (errorType === "entity.too.large") {
    res.status(413).json({
      success: false,
      message: "Request body too large",
    });

    return;
  }

  if (errorType === "encoding.unsupported" || errorType === "charset.unsupported") {
    res.status(415).json({
      success: false,
      message: "Unsupported request encoding",
    });

    return;
  }

  logger.error("Unexpected API request failure");

  res.status(500).json({
    success: false,
    message: "Internal server error",
  });
};
