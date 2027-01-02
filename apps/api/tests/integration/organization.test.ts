import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { test } from "node:test";

import express from "express";
import { z } from "zod";

import { prisma, connectDatabase, disconnectDatabase } from "../../src/database/client.js";

import { createAccessTokenService } from "../../src/security/access-token.js";
import { createSessionService } from "../../src/modules/auth/session.service.js";
import { createOrganizationRouter } from "../../src/modules/organizations/organization.routes.js";

test("organization APIs enforce tenant isolation and membership roles", async () => {
  const emailA = `tenant-a-${randomUUID()}@example.com`;
  const emailB = `tenant-b-${randomUUID()}@example.com`;

  const slugA = `tenant-a-${randomUUID()}`;
  const slugB = `tenant-b-${randomUUID()}`;

  await connectDatabase();

  try {
    const userA = await prisma.user.create({
      data: {
        email: emailA,
        displayName: "Company A Owner",
      },
    });

    const userB = await prisma.user.create({
      data: {
        email: emailB,
        displayName: "Company B Owner",
        platformRole: "ADMIN",
      },
    });

    const tokenService = createAccessTokenService(randomBytes(32).toString("hex"));

    const sessionService = createSessionService(prisma, tokenService);

    async function issueToken(userId: string) {
      const expiresAt = new Date(Date.now() + 900000);

      const session = await prisma.authSession.create({
        data: {
          userId,
          expiresAt,
        },
      });

      return tokenService.sign(userId, session.id, expiresAt);
    }

    const tokenA = await issueToken(userA.id);
    const tokenB = await issueToken(userB.id);

    const app = express();

    app.use(express.json());

    app.use("/api/organizations", createOrganizationRouter(prisma, sessionService));

    const server = app.listen(0, "127.0.0.1");

    try {
      await once(server, "listening");

      const address = server.address();

      assert.ok(address && typeof address !== "string");

      const baseUrl = `http://127.0.0.1:${address.port}/api/organizations`;

      function request(path: string, token?: string, body?: Record<string, unknown>) {
        const headers = new Headers();

        if (token) {
          headers.set("Authorization", `Bearer ${token}`);
        }

        if (body) {
          headers.set("Content-Type", "application/json");

          return fetch(`${baseUrl}${path}`, {
            method: "POST",
            headers,
            body: JSON.stringify(body),
          });
        }

        return fetch(`${baseUrl}${path}`, { headers });
      }

      async function status(response: Promise<Response>) {
        const result = await response;
        await result.arrayBuffer();
        return result.status;
      }

      const responseA = await request("", tokenA, {
        name: "Company A",
        slug: slugA,
      });

      const responseB = await request("", tokenB, {
        name: "Company B",
        slug: slugB,
      });

      assert.equal(responseA.status, 201);
      assert.equal(responseB.status, 201);

      const schema = z.object({
        organization: z.object({
          id: z.uuid(),
          role: z.literal("OWNER"),
        }),
      });

      const orgA = schema.parse(await responseA.json()).organization;

      const orgB = schema.parse(await responseB.json()).organization;

      assert.equal(await status(request("")), 401);

      assert.equal(await status(request(`/${orgA.id}`, tokenA)), 200);

      assert.equal(await status(request(`/${orgB.id}`, tokenA)), 404);

      assert.equal(await status(request(`/${orgA.id}`, tokenB)), 404);

      assert.equal(await status(request(`/${orgA.id}/members`, tokenB)), 404);

      const listing = await request("", tokenA);
      assert.equal(listing.status, 200);

      const listSchema = z.object({
        organizations: z.array(z.object({ id: z.uuid() })),
      });

      const list = listSchema.parse(await listing.json());

      assert.deepEqual(
        list.organizations.map((org) => org.id),
        [orgA.id],
      );

      assert.equal(
        await status(
          request("", tokenA, {
            name: "Duplicate Company",
            slug: slugA,
          }),
        ),
        409,
      );

      assert.equal(await status(request("/invalid-id", tokenA)), 400);

      await prisma.organizationMembership.create({
        data: {
          organizationId: orgA.id,
          userId: userB.id,
          role: "RECRUITER",
        },
      });

      assert.equal(await status(request(`/${orgA.id}`, tokenB)), 200);

      assert.equal(await status(request(`/${orgA.id}/members`, tokenB)), 403);

      await prisma.organizationMembership.update({
        where: {
          organizationId_userId: {
            organizationId: orgA.id,
            userId: userB.id,
          },
        },
        data: {
          role: "ADMIN",
        },
      });

      assert.equal(await status(request(`/${orgA.id}/members`, tokenB)), 200);

      await prisma.organizationMembership.delete({
        where: {
          organizationId_userId: {
            organizationId: orgA.id,
            userId: userB.id,
          },
        },
      });

      assert.equal(await status(request(`/${orgA.id}`, tokenB)), 404);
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
      await prisma.organizationMembership.deleteMany({
        where: {
          organization: {
            slug: { in: [slugA, slugB] },
          },
        },
      });

      await prisma.organization.deleteMany({
        where: {
          slug: { in: [slugA, slugB] },
        },
      });

      await prisma.user.deleteMany({
        where: {
          email: { in: [emailA, emailB] },
        },
      });
    } finally {
      await disconnectDatabase();
    }
  }
});
