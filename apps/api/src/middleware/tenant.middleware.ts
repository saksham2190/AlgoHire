import type { RequestHandler } from "express";

import { z } from "zod";

import { createLogger } from "@algohire/logger";

import { env } from "../config/env.js";

import type { OrganizationRole, PrismaClient } from "../generated/prisma/client.ts";

export interface TenantContext {
  organizationId: string;
  userId: string;
  role: OrganizationRole;
}

declare module "express-serve-static-core" {
  interface Request {
    tenant?: TenantContext;
  }
}

const logger = createLogger("algohire-tenant", env.NODE_ENV);

export function createTenantMiddleware(prisma: PrismaClient): RequestHandler {
  return async (req, res, next) => {
    res.setHeader("Cache-Control", "no-store");

    if (!req.auth) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });

      return;
    }

    const result = z.uuid().safeParse(req.params.organizationId);

    if (!result.success) {
      res.status(400).json({
        success: false,
        message: "Invalid organization ID",
      });

      return;
    }

    try {
      const membership = await prisma.organizationMembership.findUnique({
        where: {
          organizationId_userId: {
            organizationId: result.data,
            userId: req.auth.user.id,
          },
        },

        select: {
          organizationId: true,
          userId: true,
          role: true,
        },
      });

      if (!membership) {
        res.status(404).json({
          success: false,
          message: "Organization not found",
        });

        return;
      }

      req.tenant = membership;
    } catch {
      logger.error("Tenant validation failed");

      res.status(503).json({
        success: false,
        message: "Organization service unavailable",
      });

      return;
    }

    next();
  };
}

export function requireOrganizationRoles(...allowedRoles: OrganizationRole[]): RequestHandler {
  return (req, res, next) => {
    if (!req.tenant) {
      res.status(404).json({
        success: false,
        message: "Organization not found",
      });

      return;
    }

    if (!allowedRoles.includes(req.tenant.role)) {
      res.status(403).json({
        success: false,
        message: "Insufficient organization permissions",
      });

      return;
    }

    next();
  };
}
