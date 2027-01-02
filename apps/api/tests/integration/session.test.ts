import assert from "node:assert/strict";

import { randomBytes, randomUUID } from "node:crypto";

import { test } from "node:test";

import { prisma, connectDatabase, disconnectDatabase } from "../../src/database/client.js";

import { createAuthService } from "../../src/modules/auth/auth.service.js";

import { createLoginService } from "../../src/modules/auth/login.service.js";

import { createRefreshService } from "../../src/modules/auth/refresh.service.js";

import { createSessionService } from "../../src/modules/auth/session.service.js";

import { createAccessTokenService } from "../../src/security/access-token.js";

test("logout revokes a session without affecting other sessions", async () => {
  const email = `session-${randomUUID()}@example.com`;

  const password = "AlgoHire-Test-Password-2027";

  await connectDatabase();

  try {
    const tokenService = createAccessTokenService(randomBytes(32).toString("hex"));

    const authService = createAuthService(prisma);

    const loginService = await createLoginService(prisma, tokenService);

    const refreshService = createRefreshService(prisma, tokenService);

    const sessionService = createSessionService(prisma, tokenService);

    await authService.register({
      displayName: "Session Test Candidate",
      email,
      password,
    });

    const firstLogin = await loginService.login({
      email,
      password,
    });

    const secondLogin = await loginService.login({
      email,
      password,
    });

    assert.ok(firstLogin);
    assert.ok(secondLogin);

    const firstIdentity = await sessionService.authenticate(firstLogin.accessToken);

    const secondIdentity = await sessionService.authenticate(secondLogin.accessToken);

    assert.ok(firstIdentity);
    assert.ok(secondIdentity);

    assert.notEqual(firstIdentity.sessionId, secondIdentity.sessionId);

    const rotated = await refreshService.refresh(firstLogin.refreshToken);

    assert.ok(rotated);

    await sessionService.revokeByRefreshToken(rotated.refreshToken);

    const revokedSession = await prisma.authSession.findUnique({
      where: {
        id: firstIdentity.sessionId,
      },
    });

    assert.ok(revokedSession?.revokedAt);

    assert.equal(await sessionService.authenticate(firstLogin.accessToken), null);

    assert.equal(await sessionService.authenticate(rotated.accessToken), null);

    assert.equal(await refreshService.refresh(rotated.refreshToken), null);

    assert.ok(await sessionService.authenticate(secondLogin.accessToken));

    await sessionService.revokeByRefreshToken(rotated.refreshToken);

    await sessionService.revokeByRefreshToken("invalid-refresh-token");

    assert.equal(await sessionService.authenticate("invalid-access-token"), null);

    await prisma.user.update({
      where: { email },

      data: {
        status: "DISABLED",
      },
    });

    assert.equal(await sessionService.authenticate(secondLogin.accessToken), null);
  } finally {
    try {
      await prisma.user.deleteMany({
        where: {
          email,
        },
      });
    } finally {
      await disconnectDatabase();
    }
  }
});
