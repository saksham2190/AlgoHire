import { createHash, randomBytes } from "node:crypto";

import type { Prisma, PrismaClient, OrganizationRole } from "../../generated/prisma/client.ts";

import type { CreateInvitationInput, MembershipRole } from "./membership.schema.js";

const INVITATION_TTL_MS = 48 * 60 * 60 * 1000;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function canInvite(actorRole: OrganizationRole | undefined, targetRole: MembershipRole): boolean {
  return actorRole === "OWNER" || (actorRole === "ADMIN" && targetRole === "RECRUITER");
}

export function createMembershipService(prisma: PrismaClient) {
  async function withOrganizationLock<T>(
    organizationId: string,
    operation: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T | null> {
    return prisma.$transaction(
      async (tx) => {
        const rows = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT "id"
          FROM "organizations"
          WHERE "id" = ${organizationId}::uuid
          FOR UPDATE
        `;

        if (rows.length !== 1) {
          return null;
        }

        return operation(tx);
      },

      {
        isolationLevel: "ReadCommitted",
      },
    );
  }

  async function getRole(tx: Prisma.TransactionClient, organizationId: string, userId: string) {
    const member = await tx.organizationMembership.findFirst({
      where: {
        organizationId,
        userId,

        user: {
          status: "ACTIVE",
        },
      },

      select: {
        role: true,
      },
    });

    return member?.role;
  }

  async function createInvitation(
    organizationId: string,
    actorId: string,
    input: CreateInvitationInput,
  ) {
    return withOrganizationLock(
      organizationId,

      async (tx) => {
        const actorRole = await getRole(tx, organizationId, actorId);

        if (!canInvite(actorRole, input.role)) {
          return null;
        }

        const recipient = await tx.user.findFirst({
          where: {
            id: input.invitedUserId,
            status: "ACTIVE",
          },

          select: {
            id: true,
          },
        });

        if (!recipient) {
          return null;
        }

        const existingMembership = await tx.organizationMembership.findUnique({
          where: {
            organizationId_userId: {
              organizationId,
              userId: recipient.id,
            },
          },
        });

        if (existingMembership) {
          return null;
        }

        const now = new Date();

        const pendingInvitation = await tx.organizationInvitation.findFirst({
          where: {
            organizationId,
            invitedUserId: recipient.id,
            acceptedAt: null,
            revokedAt: null,

            expiresAt: {
              gt: now,
            },
          },
        });

        if (pendingInvitation) {
          return null;
        }

        const token = randomBytes(32).toString("hex");

        const expiresAt = new Date(now.getTime() + INVITATION_TTL_MS);

        const invitation = await tx.organizationInvitation.create({
          data: {
            organizationId,
            invitedUserId: recipient.id,
            createdByUserId: actorId,
            role: input.role,
            tokenHash: hashToken(token),
            expiresAt,
          },

          select: {
            id: true,
            role: true,
            expiresAt: true,
          },
        });

        return {
          ...invitation,
          token,
        };
      },
    );
  }

  async function acceptInvitation(userId: string, token: string) {
    if (!/^[a-f0-9]{64}$/.test(token)) {
      return null;
    }

    const tokenHash = hashToken(token);

    const initialInvitation = await prisma.organizationInvitation.findUnique({
      where: {
        tokenHash,
      },

      select: {
        organizationId: true,
        invitedUserId: true,
      },
    });

    if (!initialInvitation || initialInvitation.invitedUserId !== userId) {
      return null;
    }

    return withOrganizationLock(
      initialInvitation.organizationId,

      async (tx) => {
        const invitation = await tx.organizationInvitation.findUnique({
          where: {
            tokenHash,
          },
        });

        const now = new Date();

        if (
          !invitation ||
          invitation.invitedUserId !== userId ||
          invitation.acceptedAt ||
          invitation.revokedAt ||
          invitation.expiresAt <= now
        ) {
          return null;
        }

        const creatorRole = await getRole(
          tx,
          invitation.organizationId,
          invitation.createdByUserId,
        );

        if (!canInvite(creatorRole, invitation.role)) {
          return null;
        }

        const recipient = await tx.user.findFirst({
          where: {
            id: userId,
            status: "ACTIVE",
          },

          select: {
            id: true,
          },
        });

        if (!recipient) {
          return null;
        }

        const existingMember = await tx.organizationMembership.findUnique({
          where: {
            organizationId_userId: {
              organizationId: invitation.organizationId,
              userId,
            },
          },
        });

        if (existingMember) {
          return null;
        }

        const membership = await tx.organizationMembership.create({
          data: {
            organizationId: invitation.organizationId,
            userId,
            role: invitation.role,
          },
        });

        await tx.organizationInvitation.update({
          where: {
            id: invitation.id,
          },

          data: {
            acceptedAt: now,
          },
        });

        return membership;
      },
    );
  }

  async function revokeInvitation(organizationId: string, actorId: string, invitationId: string) {
    return withOrganizationLock(
      organizationId,

      async (tx) => {
        const actorRole = await getRole(tx, organizationId, actorId);

        const invitation = await tx.organizationInvitation.findFirst({
          where: {
            id: invitationId,
            organizationId,
          },
        });

        if (!invitation) {
          return false;
        }

        const allowed =
          actorRole === "OWNER" ||
          (actorRole === "ADMIN" &&
            invitation.createdByUserId === actorId &&
            invitation.role === "RECRUITER");

        if (!allowed) {
          return false;
        }

        const result = await tx.organizationInvitation.updateMany({
          where: {
            id: invitationId,
            organizationId,
            acceptedAt: null,
            revokedAt: null,
          },

          data: {
            revokedAt: new Date(),
          },
        });

        return result.count === 1;
      },
    );
  }

  async function updateMemberRole(
    organizationId: string,
    actorId: string,
    targetUserId: string,
    role: MembershipRole,
  ) {
    return withOrganizationLock(
      organizationId,

      async (tx) => {
        const actorRole = await getRole(tx, organizationId, actorId);

        if (actorRole !== "OWNER") {
          return false;
        }

        const result = await tx.organizationMembership.updateMany({
          where: {
            organizationId,
            userId: targetUserId,

            role: {
              not: "OWNER",
            },
          },

          data: {
            role,
          },
        });

        if (result.count !== 1) {
          return false;
        }

        if (role === "RECRUITER") {
          await tx.organizationInvitation.updateMany({
            where: {
              organizationId,
              createdByUserId: targetUserId,
              acceptedAt: null,
              revokedAt: null,
            },

            data: {
              revokedAt: new Date(),
            },
          });
        }

        return true;
      },
    );
  }

  async function removeMember(organizationId: string, actorId: string, targetUserId: string) {
    return withOrganizationLock(
      organizationId,

      async (tx) => {
        const actorRole = await getRole(tx, organizationId, actorId);

        if (actorRole !== "OWNER") {
          return false;
        }

        const result = await tx.organizationMembership.deleteMany({
          where: {
            organizationId,
            userId: targetUserId,

            role: {
              not: "OWNER",
            },
          },
        });

        if (result.count !== 1) {
          return false;
        }

        await tx.organizationInvitation.updateMany({
          where: {
            organizationId,
            acceptedAt: null,
            revokedAt: null,

            OR: [
              {
                invitedUserId: targetUserId,
              },
              {
                createdByUserId: targetUserId,
              },
            ],
          },

          data: {
            revokedAt: new Date(),
          },
        });

        return true;
      },
    );
  }

  return {
    createInvitation,
    acceptInvitation,
    revokeInvitation,
    updateMemberRole,
    removeMember,
  };
}
