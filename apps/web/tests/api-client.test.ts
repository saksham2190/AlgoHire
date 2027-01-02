import assert from "node:assert/strict";
import { test } from "node:test";

import { z } from "zod";

import { createApiClient } from "../src/services/api-client";

const responseSchema = z.object({
  success: z.literal(true),
});

test("API client includes authentication request headers", async () => {
  const fetcher: typeof fetch = async (_input, init) => {
    const headers = new Headers(init?.headers);

    assert.equal(init?.method, "POST");

    assert.equal(init?.credentials, "same-origin");

    assert.equal(headers.get("X-AlgoHire-Request"), "1");

    assert.equal(headers.get("Authorization"), "Bearer test-token");

    assert.equal(headers.get("Content-Type"), "application/json");

    return Response.json({
      success: true,
    });
  };

  const client = createApiClient(fetcher);

  await client.requestJson("/api/auth/login", responseSchema, {
    method: "POST",
    body: {
      email: "test@example.com",
    },
    token: "test-token",
  });
});

test("API client validates successful responses", async () => {
  const fetcher: typeof fetch = async () =>
    Response.json({
      success: true,
    });

  const client = createApiClient(fetcher);

  const result = await client.requestJson("/api/health", responseSchema);

  assert.equal(result.success, true);
});

test("API client rejects unexpected response formats", async () => {
  const fetcher: typeof fetch = async () =>
    Response.json({
      invalid: true,
    });

  const client = createApiClient(fetcher);

  await assert.rejects(client.requestJson("/api/health", responseSchema), {
    name: "ApiError",
    status: 502,
  });
});

test("API client handles HTTP 401 responses", async () => {
  const fetcher: typeof fetch = async () =>
    Response.json(
      {
        success: false,
        message: "Unauthorized",
      },
      {
        status: 401,
      },
    );

  const client = createApiClient(fetcher);

  await assert.rejects(client.requestJson("/api/auth/me", responseSchema), {
    name: "ApiError",
    status: 401,
  });
});

test("API client handles logout with HTTP 204", async () => {
  const fetcher: typeof fetch = async () =>
    new Response(null, {
      status: 204,
    });

  const client = createApiClient(fetcher);

  await client.requestNoContent("/api/auth/logout", {
    method: "POST",
  });
});

test("API client handles network failures", async () => {
  const fetcher: typeof fetch = async () => {
    throw new Error("Network failure");
  };

  const client = createApiClient(fetcher);

  await assert.rejects(client.requestJson("/api/health", responseSchema), {
    name: "ApiError",
    status: 0,
  });
});
