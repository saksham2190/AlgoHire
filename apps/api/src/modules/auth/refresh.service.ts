import type { PrismaClient } from "../../generated/prisma/client.ts";

import { ACCESS_TOKEN_TTL_SECONDS } from "../../security/access-token.js";

import type { AccessTokenService } from "../../security/access-token.js";

import { generateRefreshToken, hashRefreshToken } from "../../security/refresh-token.js";

export function createRefreshService(prisma: PrismaClient, accessTokenService: AccessTokenService) {
  async function refresh(rawToken: string) {
    if (!/^[a-f0-9]{64}$/.test(rawToken)) {
      return null;
    }

    const tokenHash = hashRefreshToken(rawToken);

    return prisma.$transaction(
      async (tx) => {
        const existingToken = await tx.refreshToken.findUnique({
          where: { tokenHash },

          select: {
            sessionId: true,
          },
        });

        if (!existingToken) {
          return null;
        }

        const lockedSessions = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT "id"
          FROM "auth_sessions"
          WHERE "id" = ${existingToken.sessionId}::uuid
          FOR UPDATE
        `;

        if (lockedSessions.length !== 1) {
          return null;
        }

        const token = await tx.refreshToken.findUnique({
          where: { tokenHash },

          include: {
            session: {
              include: {
                user: {
                  select: {
                    status: true,
                  },
                },
              },
            },
          },
        });

        if (!token) {
          return null;
        }

        const now = new Date();
        const session = token.session;

        if (session.revokedAt || session.expiresAt <= now || session.user.status !== "ACTIVE") {
          return null;
        }

        if (token.consumedAt) {
          await tx.authSession.update({
            where: {
              id: session.id,
            },

            data: {
              revokedAt: now,
            },
          });

          return null;
        }

        if (token.expiresAt <= now) {
          return null;
        }

        const expiresIn = Math.min(
          ACCESS_TOKEN_TTL_SECONDS,

          Math.floor(session.expiresAt.getTime() / 1000) - Math.floor(now.getTime() / 1000),
        );

        if (expiresIn <= 0) {
          return null;
        }

        const newRefreshToken = generateRefreshToken();

        const accessToken = await accessTokenService.sign(
          session.userId,
          session.id,
          session.expiresAt,
          now,
        );

        await tx.refreshToken.update({
          where: {
            id: token.id,
          },

          data: {
            consumedAt: now,
          },
        });

        await tx.refreshToken.create({
          data: {
            sessionId: session.id,
            tokenHash: newRefreshToken.tokenHash,
            expiresAt: session.expiresAt,
          },
        });

        await tx.authSession.update({
          where: {
            id: session.id,
          },

          data: {
            lastUsedAt: now,
          },
        });

        return {
          accessToken,
          tokenType: "Bearer" as const,
          expiresIn,

          refreshToken: newRefreshToken.rawToken,

          refreshExpiresAt: session.expiresAt,
        };
      },

      {
        isolationLevel: "ReadCommitted",
      },
    );
  }

  return {
    refresh,
  };
}

export type RefreshService = ReturnType<typeof createRefreshService>;
