import { test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { healthResponseSchema } from "@algohire/contracts";
import app from "../../src/app.js";

test("GET /api/health returns HTTP 200", async () => {
  const response = await request(app).get("/api/health");

  assert.equal(response.status, 200);

  const payload: unknown = response.body;

  const result = healthResponseSchema.safeParse(payload);

  assert.equal(result.success, true);
});

test("unknown API route returns HTTP 404", async () => {
  const response = await request(app).get("/api/unknown-route");

  assert.equal(response.status, 404);

  assert.deepEqual(response.body, {
    success: false,
    message: "Route not found",
  });
});
