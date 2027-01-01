import { createLogger } from "@algohire/logger";
import app from "./app.js";
import { env } from "./config/env.js";

const logger = createLogger("algohire-api", env.NODE_ENV);

const PORT = env.PORT;
const HOST = env.HOST;

const server = app.listen(PORT, HOST, () => {
  logger.info(
    {
      host: HOST,
      port: PORT,
      environment: env.NODE_ENV,
    },
    "AlgoHire API started",
  );
});

server.on("error", (error) => {
  logger.error({ err: error }, "Server error");
  process.exitCode = 1;
});

function shutdown(signal: string): void {
  logger.info({ signal }, "Shutting down API server");

  server.close((error) => {
    if (error) {
      logger.error({ err: error }, "Shutdown failed");
      process.exitCode = 1;
      return;
    }

    logger.info("API server stopped");
  });
}

process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));
