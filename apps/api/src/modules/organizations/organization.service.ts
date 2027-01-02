import type { PrismaClient } from "../../generated/prisma/client.ts";

import type { CreateOrganizationInput, PaginationInput } from "./organization.schema.js";

const organizationSelect = {
  id: true,
  name: true,
  slug: true,
  createdAt: true,
  updatedAt: true,
} as const;

function paginate<T>(records: T[], pagination: PaginationInput) {
  return {
    items: records.slice(0, pagination.limit),
    page: pagination.page,
    hasMore: records.length > pagination.limit,
  };
}

export function createOrganizationService(prisma: PrismaClient) {
  async function create(userId: string, input: CreateOrganizationInput) {
    try {
      const organization = await prisma.organization.create({
        data: {
          name: input.name,
          slug: input.slug,

          memberships: {
            create: {
              userId,
              role: "OWNER",
            },
          },
        },

        select: organizationSelect,
      });

      return {
        ...organization,
        role: "OWNER" as const,
      };
    } catch (error: unknown) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "P2002"
      ) {
        return null;
      }

      throw error;
    }
  }

  async function list(userId: string, pagination: PaginationInput) {
    const memberships = await prisma.organizationMembership.findMany({
      where: {
        userId,
      },

      orderBy: [{ createdAt: "desc" }, { organizationId: "asc" }],

      skip: (pagination.page - 1) * pagination.limit,

      take: pagination.limit + 1,

      select: {
        role: true,

        organization: {
          select: organizationSelect,
        },
      },
    });

    const organizations = memberships.map((membership) => ({
      ...membership.organization,
      role: membership.role,
    }));

    return paginate(organizations, pagination);
  }

  async function getById(userId: string, organizationId: string) {
    const membership = await prisma.organizationMembership.findUnique({
      where: {
        organizationId_userId: {
          organizationId,
          userId,
        },
      },

      select: {
        role: true,

        organization: {
          select: organizationSelect,
        },
      },
    });

    if (!membership) {
      return null;
    }

    return {
      ...membership.organization,
      role: membership.role,
    };
  }

  async function listMembers(userId: string, organizationId: string, pagination: PaginationInput) {
    const members = await prisma.organizationMembership.findMany({
      where: {
        organizationId,

        organization: {
          memberships: {
            some: {
              userId,

              role: {
                in: ["OWNER", "ADMIN"],
              },
            },
          },
        },
      },

      orderBy: [{ createdAt: "asc" }, { userId: "asc" }],

      skip: (pagination.page - 1) * pagination.limit,

      take: pagination.limit + 1,

      select: {
        userId: true,
        role: true,
        createdAt: true,

        user: {
          select: {
            displayName: true,
          },
        },
      },
    });

    return paginate(members, pagination);
  }

  return {
    create,
    list,
    getById,
    listMembers,
  };
}

export type OrganizationService = ReturnType<typeof createOrganizationService>;
