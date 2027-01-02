import assert from "node:assert/strict";

import { createHash, randomUUID } from "node:crypto";

import { test } from "node:test";

import { prisma, connectDatabase, disconnectDatabase } from "../../src/database/client.js";

import { createOrganizationService } from "../../src/modules/organizations/organization.service.js";

import { createMembershipService } from "../../src/modules/organizations/membership.service.js";

test("organization invitation and membership security", async () => {
  const emailOwner = `owner-${randomUUID()}@example.com`;

  const emailMember = `member-${randomUUID()}@example.com`;

  const emailOther = `other-${randomUUID()}@example.com`;

  const slug = `membership-${randomUUID()}`;

  await connectDatabase();

  try {
    const owner = await prisma.user.create({
      data: {
        email: emailOwner,
      },
    });

    const member = await prisma.user.create({
      data: {
        email: emailMember,
      },
    });

    const other = await prisma.user.create({
      data: {
        email: emailOther,
      },
    });

    const organizationService = createOrganizationService(prisma);

    const membershipService = createMembershipService(prisma);

    const organization = await organizationService.create(owner.id, {
      name: "Membership Test Company",
      slug,
    });

    assert.ok(organization);

    const orgId = organization.id;

    assert.equal(
      await membershipService.createInvitation(orgId, other.id, {
        invitedUserId: member.id,
        role: "ADMIN",
      }),
      null,
    );

    const invitation = await membershipService.createInvitation(orgId, owner.id, {
      invitedUserId: member.id,
      role: "RECRUITER",
    });

    assert.ok(invitation);

    const stored = await prisma.organizationInvitation.findUnique({
      where: {
        id: invitation.id,
      },
    });

    assert.ok(stored);

    assert.notEqual(stored.tokenHash, invitation.token);

    assert.equal(stored.tokenHash, createHash("sha256").update(invitation.token).digest("hex"));

    assert.equal(await membershipService.acceptInvitation(other.id, invitation.token), null);

    const results = await Promise.all([
      membershipService.acceptInvitation(member.id, invitation.token),

      membershipService.acceptInvitation(member.id, invitation.token),
    ]);

    assert.equal(results.filter((result) => result !== null).length, 1);

    assert.equal(await membershipService.acceptInvitation(member.id, invitation.token), null);

    assert.equal(
      await membershipService.updateMemberRole(orgId, member.id, owner.id, "RECRUITER"),
      false,
    );

    assert.equal(
      await membershipService.updateMemberRole(orgId, owner.id, member.id, "ADMIN"),
      true,
    );

    assert.equal(
      await membershipService.createInvitation(orgId, member.id, {
        invitedUserId: other.id,
        role: "ADMIN",
      }),
      null,
    );

    const adminInvitation = await membershipService.createInvitation(orgId, member.id, {
      invitedUserId: other.id,
      role: "RECRUITER",
    });

    assert.ok(adminInvitation);

    assert.equal(
      await membershipService.updateMemberRole(orgId, owner.id, member.id, "RECRUITER"),
      true,
    );

    assert.equal(await membershipService.acceptInvitation(other.id, adminInvitation.token), null);

    const expiredInvitation = await membershipService.createInvitation(orgId, owner.id, {
      invitedUserId: other.id,
      role: "RECRUITER",
    });

    assert.ok(expiredInvitation);

    await prisma.organizationInvitation.update({
      where: {
        id: expiredInvitation.id,
      },

      data: {
        expiresAt: new Date(Date.now() - 1000),
      },
    });

    assert.equal(await membershipService.acceptInvitation(other.id, expiredInvitation.token), null);

    const revocableInvitation = await membershipService.createInvitation(orgId, owner.id, {
      invitedUserId: other.id,
      role: "RECRUITER",
    });

    assert.ok(revocableInvitation);

    assert.equal(
      await membershipService.revokeInvitation(orgId, owner.id, revocableInvitation.id),
      true,
    );

    assert.equal(
      await membershipService.acceptInvitation(other.id, revocableInvitation.token),
      null,
    );

    assert.equal(await membershipService.removeMember(orgId, owner.id, owner.id), false);

    assert.equal(await membershipService.removeMember(orgId, owner.id, member.id), true);

    assert.equal(await organizationService.getById(member.id, orgId), null);
  } finally {
    try {
      await prisma.organizationInvitation.deleteMany({
        where: {
          organization: {
            slug,
          },
        },
      });

      await prisma.organizationMembership.deleteMany({
        where: {
          organization: {
            slug,
          },
        },
      });

      await prisma.organization.deleteMany({
        where: {
          slug,
        },
      });

      await prisma.user.deleteMany({
        where: {
          email: {
            in: [emailOwner, emailMember, emailOther],
          },
        },
      });
    } finally {
      await disconnectDatabase();
    }
  }
});
