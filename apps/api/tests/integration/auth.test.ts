import assert from "node:assert/strict";

import { randomBytes, randomUUID } from "node:crypto";

import { once } from "node:events";
import { test } from "node:test";

import express from "express";

import { prisma, connectDatabase, disconnectDatabase } from "../../src/database/client.js";

import { createAuthService } from "../../src/modules/auth/auth.service.js";

import { createLoginService } from "../../src/modules/auth/login.service.js";

import { createRefreshService } from "../../src/modules/auth/refresh.service.js";

import { createSessionService } from "../../src/modules/auth/session.service.js";

import { createAuthRouter } from "../../src/modules/auth/auth.routes.js";

import { createAccessTokenService } from "../../src/security/access-token.js";

test("protected routes enforce authentication, roles and session revocation", async () => {
  const email = `rbac-${randomUUID()}@example.com`;

  const password = "AlgoHire-Test-Password-2027";

  await connectDatabase();

  try {
    const tokenService = createAccessTokenService(randomBytes(32).toString("hex"));

    const authService = createAuthService(prisma);

    const loginService = await createLoginService(prisma, tokenService);

    const refreshService = createRefreshService(prisma, tokenService);

    const sessionService = createSessionService(prisma, tokenService);

    await authService.register({
      displayName: "RBAC Test Candidate",
      email,
      password,
    });

    const login = await loginService.login({
      email,
      password,
    });

    assert.ok(login);

    const app = express();

    app.use(express.json());

    app.use(
      "/api/auth",
      createAuthRouter(authService, loginService, refreshService, sessionService),
    );

    const server = app.listen(0, "127.0.0.1");

    try {
      await once(server, "listening");

      const address = server.address();

      assert.ok(address && typeof address !== "string");

      const baseUrl = `http://127.0.0.1:${address.port}/api/auth`;

      const authHeaders = {
        Authorization: `Bearer ${login.accessToken}`,
      };

      async function getStatus(
        path: string,
        headers: Record<string, string> = {},
      ): Promise<number> {
        const response = await fetch(`${baseUrl}${path}`, { headers });

        await response.arrayBuffer();

        return response.status;
      }

      assert.equal(await getStatus("/me"), 401);

      assert.equal(
        await getStatus("/me", {
          Authorization: "Bearer invalid-token",
        }),
        401,
      );

      const profile = await fetch(`${baseUrl}/me`, {
        headers: authHeaders,
      });

      assert.equal(profile.status, 200);

      const user = await prisma.user.findUniqueOrThrow({
        where: { email },
      });

      assert.deepEqual(await profile.json(), {
        success: true,

        user: {
          id: user.id,
          email,
          displayName: "RBAC Test Candidate",
          platformRole: "USER",
        },
      });

      assert.equal(await getStatus("/admin-access", authHeaders), 403);

      await prisma.user.update({
        where: { email },

        data: {
          platformRole: "ADMIN",
        },
      });

      assert.equal(await getStatus("/admin-access", authHeaders), 200);

      await prisma.user.update({
        where: { email },

        data: {
          platformRole: "USER",
        },
      });

      assert.equal(await getStatus("/admin-access", authHeaders), 403);

      await prisma.user.update({
        where: { email },

        data: {
          status: "DISABLED",
        },
      });

      assert.equal(await getStatus("/me", authHeaders), 401);

      await prisma.user.update({
        where: { email },

        data: {
          status: "ACTIVE",
        },
      });

      const logout = await fetch(
        `${baseUrl}/logout`,

        {
          method: "POST",

          headers: {
            "X-AlgoHire-Request": "1",

            Cookie: `algohire_refresh=${login.refreshToken}`,
          },
        },
      );

      assert.equal(logout.status, 204);

      assert.match(logout.headers.get("set-cookie") ?? "", /algohire_refresh=;/);

      assert.equal(await getStatus("/me", authHeaders), 401);
    } finally {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => {
          if (error) {
            reject(error);
          } else {
            resolve();
          }
        });
      });
    }
  } finally {
    try {
      await prisma.user.deleteMany({
        where: { email },
      });
    } finally {
      await disconnectDatabase();
    }
  }
});
