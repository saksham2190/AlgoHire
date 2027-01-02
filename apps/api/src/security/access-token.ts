import { randomUUID } from "node:crypto";

import { SignJWT, jwtVerify } from "jose";
import { z } from "zod";

export const ACCESS_TOKEN_TTL_SECONDS = 900;

const ISSUER = "algohire";
const AUDIENCE = "algohire-api";

const claimsSchema = z.object({
  sub: z.uuid(),
  sid: z.uuid(),
});

export function createAccessTokenService(secret: string | undefined) {
  if (!secret || !/^[a-fA-F0-9]{64}$/.test(secret)) {
    throw new Error("JWT_ACCESS_SECRET must be a valid 32-byte hexadecimal secret");
  }

  const key = Buffer.from(secret, "hex");

  async function sign(
    userId: string,
    sessionId: string,
    sessionExpiresAt?: Date,
    now = new Date(),
  ): Promise<string> {
    const issuedAt = Math.floor(now.getTime() / 1000);

    const expiresAt = Math.min(
      issuedAt + ACCESS_TOKEN_TTL_SECONDS,

      sessionExpiresAt ? Math.floor(sessionExpiresAt.getTime() / 1000) : Number.MAX_SAFE_INTEGER,
    );

    if (expiresAt <= issuedAt) {
      throw new Error("Authentication session expired");
    }

    return new SignJWT({
      sid: sessionId,
    })
      .setProtectedHeader({
        alg: "HS256",
        typ: "at+jwt",
      })
      .setSubject(userId)
      .setJti(randomUUID())
      .setIssuer(ISSUER)
      .setAudience(AUDIENCE)
      .setIssuedAt(issuedAt)
      .setExpirationTime(expiresAt)
      .sign(key);
  }

  async function verify(token: string) {
    const { payload } = await jwtVerify(token, key, {
      algorithms: ["HS256"],
      issuer: ISSUER,
      audience: AUDIENCE,
      typ: "at+jwt",
      requiredClaims: ["sub", "sid", "iat", "exp"],
    });

    const claims = claimsSchema.parse(payload);

    return {
      userId: claims.sub,
      sessionId: claims.sid,
    };
  }

  return {
    sign,
    verify,
  };
}

export type AccessTokenService = ReturnType<typeof createAccessTokenService>;
