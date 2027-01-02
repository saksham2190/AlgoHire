import { Router } from "express";

import { createLogger } from "@algohire/logger";

import { env } from "../../config/env.js";
import { createMembershipRouter } from "./membership.routes.js";
import type { PrismaClient } from "../../generated/prisma/client.ts";

import { createAuthMiddleware } from "../../middleware/auth.middleware.js";

import {
  createTenantMiddleware,
  requireOrganizationRoles,
} from "../../middleware/tenant.middleware.js";

import type { SessionService } from "../auth/session.service.js";

import { createOrganizationSchema, paginationSchema } from "./organization.schema.js";

import { createOrganizationService } from "./organization.service.js";

const logger = createLogger("algohire-organizations", env.NODE_ENV);

export function createOrganizationRouter(
  prisma: PrismaClient,
  sessionService: SessionService,
): Router {
  const router = Router();

  const organizationService = createOrganizationService(prisma);

  const requireAuth = createAuthMiddleware(sessionService);

  const requireTenant = createTenantMiddleware(prisma);

  router.use(requireAuth);
  router.use(createMembershipRouter(prisma));

  router.post("/", async (req, res) => {
    if (!req.auth) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });

      return;
    }

    const result = createOrganizationSchema.safeParse(req.body);

    if (!result.success) {
      res.status(400).json({
        success: false,
        message: "Invalid organization details",
      });

      return;
    }

    try {
      const organization = await organizationService.create(req.auth.user.id, result.data);

      if (!organization) {
        res.status(409).json({
          success: false,
          message: "Organization identifier unavailable",
        });

        return;
      }

      res.status(201).json({
        success: true,
        organization,
      });
    } catch {
      logger.error("Organization creation failed");

      res.status(500).json({
        success: false,
        message: "Unable to create organization",
      });
    }
  });

  router.get("/", async (req, res) => {
    if (!req.auth) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });

      return;
    }

    const pagination = paginationSchema.safeParse(req.query);

    if (!pagination.success) {
      res.status(400).json({
        success: false,
        message: "Invalid pagination parameters",
      });

      return;
    }

    try {
      const result = await organizationService.list(req.auth.user.id, pagination.data);

      res.status(200).json({
        success: true,
        organizations: result.items,
        page: result.page,
        hasMore: result.hasMore,
      });
    } catch {
      logger.error("Organization listing failed");

      res.status(500).json({
        success: false,
        message: "Unable to retrieve organizations",
      });
    }
  });

  router.get(
    "/:organizationId",
    requireTenant,

    async (req, res) => {
      if (!req.tenant) {
        res.status(404).json({
          success: false,
          message: "Organization not found",
        });

        return;
      }

      try {
        const organization = await organizationService.getById(
          req.tenant.userId,
          req.tenant.organizationId,
        );

        if (!organization) {
          res.status(404).json({
            success: false,
            message: "Organization not found",
          });

          return;
        }

        res.status(200).json({
          success: true,
          organization,
        });
      } catch {
        logger.error("Organization retrieval failed");

        res.status(500).json({
          success: false,
          message: "Unable to retrieve organization",
        });
      }
    },
  );

  router.get(
    "/:organizationId/members",
    requireTenant,
    requireOrganizationRoles("OWNER", "ADMIN"),

    async (req, res) => {
      if (!req.tenant) {
        res.status(404).json({
          success: false,
          message: "Organization not found",
        });

        return;
      }

      const pagination = paginationSchema.safeParse(req.query);

      if (!pagination.success) {
        res.status(400).json({
          success: false,
          message: "Invalid pagination parameters",
        });

        return;
      }

      try {
        const result = await organizationService.listMembers(
          req.tenant.userId,
          req.tenant.organizationId,
          pagination.data,
        );

        res.status(200).json({
          success: true,
          members: result.items,
          page: result.page,
          hasMore: result.hasMore,
        });
      } catch {
        logger.error("Member listing failed");

        res.status(500).json({
          success: false,
          message: "Unable to retrieve members",
        });
      }
    },
  );

  return router;
}
