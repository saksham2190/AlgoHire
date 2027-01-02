import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { test } from "node:test";

import { prisma, connectDatabase, disconnectDatabase } from "../../src/database/client.js";

import { createAuthService } from "../../src/modules/auth/auth.service.js";

import { createLoginService } from "../../src/modules/auth/login.service.js";

import { createAccessTokenService } from "../../src/security/access-token.js";

test("login creates a valid authentication session", async () => {
  const email = `login-${randomUUID()}@example.com`;

  const password = "AlgoHire-Test-Password-2027";

  const tokenService = createAccessTokenService(randomBytes(32).toString("hex"));

  await connectDatabase();

  try {
    const authService = createAuthService(prisma);

    await authService.register({
      displayName: "Login Test Candidate",
      email,
      password,
    });

    const loginService = await createLoginService(prisma, tokenService);

    const result = await loginService.login({
      email,
      password,
    });

    assert.ok(result);

    assert.equal(result.tokenType, "Bearer");
    assert.equal(result.expiresIn, 900);

    const claims = await tokenService.verify(result.accessToken);

    const session = await prisma.authSession.findUnique({
      where: {
        id: claims.sessionId,
      },
    });

    assert.ok(session);
    assert.equal(session.userId, claims.userId);
    assert.equal(session.revokedAt, null);

    assert.equal(
      await loginService.login({
        email,
        password: "incorrect-password",
      }),
      null,
    );

    assert.equal(
      await loginService.login({
        email: `missing-${randomUUID()}@example.com`,
        password,
      }),
      null,
    );

    await prisma.user.update({
      where: { email },

      data: {
        status: "DISABLED",
      },
    });

    assert.equal(
      await loginService.login({
        email,
        password,
      }),
      null,
    );

    const sessionCount = await prisma.authSession.count({
      where: {
        userId: claims.userId,
      },
    });

    assert.equal(sessionCount, 1);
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

test("JWT verification rejects an incorrect signing key", async () => {
  const firstService = createAccessTokenService(randomBytes(32).toString("hex"));

  const secondService = createAccessTokenService(randomBytes(32).toString("hex"));

  const token = await firstService.sign(randomUUID(), randomUUID());

  await assert.rejects(() => secondService.verify(token));
});

test("JWT service rejects invalid signing secrets", () => {
  assert.throws(() => createAccessTokenService("invalid-secret"));

  assert.throws(() => createAccessTokenService(undefined));
});
