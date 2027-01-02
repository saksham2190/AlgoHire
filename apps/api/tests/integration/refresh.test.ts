import assert from "node:assert/strict";

import { randomBytes, randomUUID } from "node:crypto";

import { test } from "node:test";

import { prisma, connectDatabase, disconnectDatabase } from "../../src/database/client.js";

import { createAuthService } from "../../src/modules/auth/auth.service.js";

import { createLoginService } from "../../src/modules/auth/login.service.js";

import { createRefreshService } from "../../src/modules/auth/refresh.service.js";

import { createAccessTokenService } from "../../src/security/access-token.js";

import { hashRefreshToken } from "../../src/security/refresh-token.js";

test("refresh rotates tokens and revokes replayed sessions", async () => {
  const email = `refresh-${randomUUID()}@example.com`;

  const password = "AlgoHire-Test-Password-2027";

  await connectDatabase();

  try {
    const tokenService = createAccessTokenService(randomBytes(32).toString("hex"));

    const authService = createAuthService(prisma);

    const loginService = await createLoginService(prisma, tokenService);

    const refreshService = createRefreshService(prisma, tokenService);

    await authService.register({
      displayName: "Refresh Test Candidate",
      email,
      password,
    });

    const login = await loginService.login({
      email,
      password,
    });

    assert.ok(login);

    const claims = await tokenService.verify(login.accessToken);

    const initialToken = await prisma.refreshToken.findUnique({
      where: {
        tokenHash: hashRefreshToken(login.refreshToken),
      },
    });

    assert.ok(initialToken);

    assert.notEqual(initialToken.tokenHash, login.refreshToken);

    const rotated = await refreshService.refresh(login.refreshToken);

    assert.ok(rotated);

    assert.notEqual(rotated.refreshToken, login.refreshToken);

    assert.notEqual(rotated.accessToken, login.accessToken);

    const rotatedClaims = await tokenService.verify(rotated.accessToken);

    assert.equal(rotatedClaims.sessionId, claims.sessionId);

    const consumedToken = await prisma.refreshToken.findUnique({
      where: {
        id: initialToken.id,
      },
    });

    assert.ok(consumedToken?.consumedAt);

    const replay = await refreshService.refresh(login.refreshToken);

    assert.equal(replay, null);

    const revokedSession = await prisma.authSession.findUnique({
      where: {
        id: claims.sessionId,
      },
    });

    assert.ok(revokedSession?.revokedAt);

    assert.equal(await refreshService.refresh(rotated.refreshToken), null);

    const secondLogin = await loginService.login({
      email,
      password,
    });

    assert.ok(secondLogin);

    const concurrentResults = await Promise.all([
      refreshService.refresh(secondLogin.refreshToken),

      refreshService.refresh(secondLogin.refreshToken),
    ]);

    assert.equal(
      concurrentResults.filter((result) => result !== null).length,

      1,
    );

    const secondClaims = await tokenService.verify(secondLogin.accessToken);

    const secondSession = await prisma.authSession.findUnique({
      where: {
        id: secondClaims.sessionId,
      },
    });

    assert.ok(secondSession?.revokedAt);

    const thirdLogin = await loginService.login({
      email,
      password,
    });

    assert.ok(thirdLogin);

    const thirdClaims = await tokenService.verify(thirdLogin.accessToken);

    await prisma.authSession.update({
      where: {
        id: thirdClaims.sessionId,
      },

      data: {
        expiresAt: new Date(Date.now() - 1000),
      },
    });

    assert.equal(await refreshService.refresh(thirdLogin.refreshToken), null);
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
