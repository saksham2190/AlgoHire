import { before, after, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

import { prisma, connectDatabase, disconnectDatabase } from "../../src/database/client.js";

import { redis, connectRedis, disconnectRedis } from "../../src/config/redis.js";

before(async () => {
  await connectDatabase();
  await connectRedis();
});

after(async () => {
  await Promise.all([disconnectDatabase(), disconnectRedis()]);
});

test("PostgreSQL executes a real database query", async () => {
  const result = await prisma.$queryRaw<Array<{ value: number }>>`SELECT 1 AS value`;

  assert.equal(result[0]?.value, 1);
});

test("database supports users, organizations and memberships", async () => {
  const id = randomUUID();

  const email = `infra-${id}@example.test`;
  const slug = `infra-${id}`;

  await assert.rejects(
    prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email,
          displayName: "Integration Test",
        },
      });

      const organization = await tx.organization.create({
        data: {
          name: "Integration Test Organization",
          slug,
        },
      });

      const membership = await tx.organizationMembership.create({
        data: {
          userId: user.id,
          organizationId: organization.id,
          role: "OWNER",
        },
      });

      assert.equal(membership.userId, user.id);

      assert.equal(membership.organizationId, organization.id);

      assert.equal(membership.role, "OWNER");

      throw new Error("intentional_test_rollback");
    }),

    /intentional_test_rollback/,
  );

  assert.equal(
    await prisma.user.count({
      where: { email },
    }),
    0,
  );

  assert.equal(
    await prisma.organization.count({
      where: { slug },
    }),
    0,
  );
});

test("Redis can store and retrieve data", async () => {
  const key = `algohire:infra:test:${randomUUID()}`;

  try {
    await redis.set(key, "available", "EX", 30);

    const value = await redis.get(key);

    assert.equal(value, "available");
  } finally {
    await redis.del(key);
  }
});
