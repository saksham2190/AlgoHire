import { createLogger } from "@algohire/logger";
import { env } from "./config/env.js";

const logger = createLogger("algohire-ai-worker", env.NODE_ENV);

const nodeVersion = process.versions.node;
const majorVersion = Number(nodeVersion.split(".")[0]);

if (!Number.isInteger(majorVersion) || majorVersion < 22) {
  throw new Error("AI worker requires Node.js 22 or higher");
}

logger.info(
  {
    nodeVersion,
    environment: env.NODE_ENV,
  },
  "AI worker bootstrap verified",
);

logger.info("AI queue processing is not configured yet.");
