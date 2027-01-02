import { randomBytes, createHash } from "node:crypto";

export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function hashRefreshToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function generateRefreshToken() {
  const rawToken = randomBytes(32).toString("hex");

  return {
    rawToken,
    tokenHash: hashRefreshToken(rawToken),
  };
}
