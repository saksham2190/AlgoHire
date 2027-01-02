import { randomBytes, randomUUID } from "node:crypto";

import type { PrismaClient } from "../../generated/prisma/client.ts";

import { hashPassword, verifyPassword } from "../../security/password.js";

import { ACCESS_TOKEN_TTL_SECONDS } from "../../security/access-token.js";

import type { AccessTokenService } from "../../security/access-token.js";

import { generateRefreshToken, SESSION_TTL_MS } from "../../security/refresh-token.js";

import type { LoginInput } from "./auth.schema.js";

export async function createLoginService(
  prisma: PrismaClient,
  accessTokenService: AccessTokenService,
) {
  const dummyPasswordHash = await hashPassword(randomBytes(32).toString("hex"));

  async function login(input: LoginInput) {
    const user = await prisma.user.findUnique({
      where: {
        email: input.email,
      },

      select: {
        id: true,
        status: true,

        passwordCredential: {
          select: {
            passwordHash: true,
          },
        },
      },
    });

    const passwordHash = user?.passwordCredential?.passwordHash ?? dummyPasswordHash;

    const passwordValid = await verifyPassword(passwordHash, input.password);

    if (!user || !user.passwordCredential || user.status !== "ACTIVE" || !passwordValid) {
      return null;
    }

    const sessionId = randomUUID();

    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

    const refreshToken = generateRefreshToken();

    const accessToken = await accessTokenService.sign(user.id, sessionId, expiresAt);

    await prisma.authSession.create({
      data: {
        id: sessionId,
        userId: user.id,
        expiresAt,
        lastUsedAt: new Date(),

        refreshTokens: {
          create: {
            tokenHash: refreshToken.tokenHash,
            expiresAt,
          },
        },
      },
    });

    return {
      accessToken,
      tokenType: "Bearer" as const,
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
      refreshToken: refreshToken.rawToken,
      refreshExpiresAt: expiresAt,
    };
  }

  return {
    login,
  };
}

export type LoginService = Awaited<ReturnType<typeof createLoginService>>;
