import type { PrismaClient } from "../../generated/prisma/client.ts";

import type { AccessTokenService } from "../../security/access-token.js";

import { hashRefreshToken } from "../../security/refresh-token.js";

export function createSessionService(prisma: PrismaClient, accessTokenService: AccessTokenService) {
  async function revokeByRefreshToken(rawToken: string): Promise<void> {
    if (!/^[a-f0-9]{64}$/.test(rawToken)) {
      return;
    }

    const tokenHash = hashRefreshToken(rawToken);

    const token = await prisma.refreshToken.findUnique({
      where: {
        tokenHash,
      },

      select: {
        sessionId: true,
      },
    });

    if (!token) {
      return;
    }

    await prisma.authSession.updateMany({
      where: {
        id: token.sessionId,
        revokedAt: null,
      },

      data: {
        revokedAt: new Date(),
      },
    });
  }

  async function authenticate(accessToken: string) {
    let claims: Awaited<ReturnType<AccessTokenService["verify"]>>;

    try {
      claims = await accessTokenService.verify(accessToken);
    } catch {
      return null;
    }

    const session = await prisma.authSession.findFirst({
      where: {
        id: claims.sessionId,
        userId: claims.userId,
        revokedAt: null,

        expiresAt: {
          gt: new Date(),
        },

        user: {
          status: "ACTIVE",
        },
      },

      select: {
        id: true,

        user: {
          select: {
            id: true,
            email: true,
            displayName: true,
            platformRole: true,
          },
        },
      },
    });

    if (!session) {
      return null;
    }

    return {
      sessionId: session.id,
      user: session.user,
    };
  }

  return {
    revokeByRefreshToken,
    authenticate,
  };
}

export type SessionService = ReturnType<typeof createSessionService>;
