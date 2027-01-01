import { createLogger } from "@algohire/logger";
import { env } from "./config/env.js";

const logger = createLogger("algohire-code-runner", env.NODE_ENV);

const nodeVersion = process.versions.node;
const majorVersion = Number(nodeVersion.split(".")[0]);

if (!Number.isInteger(majorVersion) || majorVersion < 22) {
  throw new Error("Code runner requires Node.js 22 or higher");
}

logger.info(
  {
    nodeVersion,
    environment: env.NODE_ENV,
  },
  "Code runner bootstrap verified",
);

logger.info("Java execution and isolation are not enabled yet.");
