import type { PrismaClient } from "../../generated/prisma/client.ts";

import { hashPassword } from "../../security/password.js";

import type { RegisterInput } from "./auth.schema.js";

export function createAuthService(prisma: PrismaClient) {
  async function register(input: RegisterInput): Promise<void> {
    const passwordHash = await hashPassword(input.password);

    try {
      await prisma.user.create({
        data: {
          displayName: input.displayName,
          email: input.email,

          passwordCredential: {
            create: {
              passwordHash,
            },
          },
        },

        select: {
          id: true,
        },
      });
    } catch (error: unknown) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "P2002"
      ) {
        return;
      }

      throw error;
    }
  }

  return {
    register,
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
