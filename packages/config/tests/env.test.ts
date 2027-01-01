import { test } from "node:test";
import assert from "node:assert/strict";
import { apiEnvSchema } from "../src/index.js";

test("environment configuration uses valid defaults", () => {
  const result = apiEnvSchema.parse({});

  assert.equal(result.PORT, 4000);
  assert.equal(result.HOST, "127.0.0.1");
  assert.equal(result.NODE_ENV, "development");
});

test("environment accepts a valid port", () => {
  const result = apiEnvSchema.parse({
    PORT: "5000",
  });

  assert.equal(result.PORT, 5000);
});

test("environment rejects an invalid port", () => {
  const result = apiEnvSchema.safeParse({
    PORT: "invalid",
  });

  assert.equal(result.success, false);
});

test("environment rejects an invalid NODE_ENV", () => {
  const result = apiEnvSchema.safeParse({
    NODE_ENV: "unknown",
  });

  assert.equal(result.success, false);
});

test("environment rejects an invalid database URL", () => {
  const result = apiEnvSchema.safeParse({
    DATABASE_URL: "not-a-url",
  });

  assert.equal(result.success, false);
});
