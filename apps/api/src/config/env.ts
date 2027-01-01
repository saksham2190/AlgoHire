import { apiEnvSchema, loadEnvironment } from "@algohire/config";

export const env = loadEnvironment(apiEnvSchema);
