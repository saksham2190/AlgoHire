import pino, { type Logger } from "pino";

export type LogEnvironment = "development" | "test" | "production";

export function createLogger(service: string, environment: LogEnvironment = "development"): Logger {
  return pino({
    name: service,

    level: environment === "test" ? "silent" : environment === "development" ? "debug" : "info",

    redact: {
      paths: [
        "password",
        "token",
        "apiKey",
        "accessToken",
        "refreshToken",
        "secret",
        "headers.authorization",
        "headers.cookie",
        "req.headers.authorization",
        "req.headers.cookie",
      ],
      censor: "[REDACTED]",
    },
  });
}
