import { Router } from "express";

import type { RequestHandler } from "express";

import { z } from "zod";

import { createLogger } from "@algohire/logger";

import { env } from "../../config/env.js";

import type { PrismaClient } from "../../generated/prisma/client.ts";

import {
  createTenantMiddleware,
  requireOrganizationRoles,
} from "../../middleware/tenant.middleware.js";

import {
  createInvitationSchema,
  acceptInvitationSchema,
  updateMemberRoleSchema,
} from "./membership.schema.js";

import { createMembershipService } from "./membership.service.js";

const logger = createLogger("algohire-memberships", env.NODE_ENV);

function safeHandler(handler: RequestHandler): RequestHandler {
  return async (req, res, next) => {
    try {
      await handler(req, res, next);
    } catch {
      logger.error("Membership operation failed");

      res.status(500).json({
        success: false,
        message: "Unable to process membership request",
      });
    }
  };
}

export function createMembershipRouter(prisma: PrismaClient): Router {
  const router = Router();

  const service = createMembershipService(prisma);

  const requireTenant = createTenantMiddleware(prisma);

  router.post(
    "/invitations/accept",

    safeHandler(async (req, res) => {
      if (!req.auth) {
        res.status(401).json({
          success: false,
          message: "Authentication required",
        });

        return;
      }

      const result = acceptInvitationSchema.safeParse(req.body);

      if (!result.success) {
        res.status(400).json({
          success: false,
          message: "Invalid invitation token",
        });

        return;
      }

      const membership = await service.acceptInvitation(req.auth.user.id, result.data.token);

      if (!membership) {
        res.status(404).json({
          success: false,
          message: "Invitation unavailable",
        });

        return;
      }

      res.status(200).json({
        success: true,
        membership,
      });
    }),
  );

  router.post(
    "/:organizationId/invitations",
    requireTenant,

    requireOrganizationRoles("OWNER", "ADMIN"),

    safeHandler(async (req, res) => {
      if (!req.tenant) {
        res.sendStatus(404);
        return;
      }

      const result = createInvitationSchema.safeParse(req.body);

      if (!result.success) {
        res.status(400).json({
          success: false,
          message: "Invalid invitation details",
        });

        return;
      }

      if (req.tenant.role === "ADMIN" && result.data.role === "ADMIN") {
        res.status(403).json({
          success: false,
          message: "Insufficient organization permissions",
        });

        return;
      }

      const invitation = await service.createInvitation(
        req.tenant.organizationId,
        req.tenant.userId,
        result.data,
      );

      if (!invitation) {
        res.status(409).json({
          success: false,
          message: "Unable to create invitation",
        });

        return;
      }

      res.status(201).json({
        success: true,
        invitation,
      });
    }),
  );

  router.delete(
    "/:organizationId/invitations/:invitationId",
    requireTenant,

    requireOrganizationRoles("OWNER", "ADMIN"),

    safeHandler(async (req, res) => {
      const parsed = z.uuid().safeParse(req.params.invitationId);

      if (!req.tenant || !parsed.success) {
        res.sendStatus(404);
        return;
      }

      const revoked = await service.revokeInvitation(
        req.tenant.organizationId,
        req.tenant.userId,
        parsed.data,
      );

      if (!revoked) {
        res.status(404).json({
          success: false,
          message: "Invitation unavailable",
        });

        return;
      }

      res.status(204).end();
    }),
  );

  router.patch(
    "/:organizationId/members/:userId",
    requireTenant,
    requireOrganizationRoles("OWNER"),

    safeHandler(async (req, res) => {
      const userId = z.uuid().safeParse(req.params.userId);

      const result = updateMemberRoleSchema.safeParse(req.body);

      if (!req.tenant || !userId.success || !result.success) {
        res.status(400).json({
          success: false,
          message: "Invalid membership details",
        });

        return;
      }

      const updated = await service.updateMemberRole(
        req.tenant.organizationId,
        req.tenant.userId,
        userId.data,
        result.data.role,
      );

      if (!updated) {
        res.status(404).json({
          success: false,
          message: "Member unavailable for modification",
        });

        return;
      }

      res.status(204).end();
    }),
  );

  router.delete(
    "/:organizationId/members/:userId",
    requireTenant,
    requireOrganizationRoles("OWNER"),

    safeHandler(async (req, res) => {
      const userId = z.uuid().safeParse(req.params.userId);

      if (!req.tenant || !userId.success) {
        res.sendStatus(404);
        return;
      }

      const removed = await service.removeMember(
        req.tenant.organizationId,
        req.tenant.userId,
        userId.data,
      );

      if (!removed) {
        res.status(404).json({
          success: false,
          message: "Member unavailable for removal",
        });

        return;
      }

      res.status(204).end();
    }),
  );

  return router;
}
