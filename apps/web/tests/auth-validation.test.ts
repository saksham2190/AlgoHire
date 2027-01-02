import assert from "node:assert/strict";
import { test } from "node:test";

import { loginFormSchema, registerFormSchema } from "../src/features/auth/auth.schema";

test("Login accepts valid credentials format", () => {
  const result = loginFormSchema.safeParse({
    email: "test@example.com",
    password: "Test-Password-2027",
  });

  assert.equal(result.success, true);
});

test("Login rejects invalid email and empty password", () => {
  const result = loginFormSchema.safeParse({
    email: "invalid-email",
    password: "",
  });

  assert.equal(result.success, false);
});

test("Registration accepts valid account details", () => {
  const result = registerFormSchema.safeParse({
    displayName: "Test Candidate",
    email: "candidate@example.com",
    password: "Test-Password-2027",
  });

  assert.equal(result.success, true);
});

test("Registration normalizes name and email", () => {
  const result = registerFormSchema.parse({
    displayName: "  Test Candidate  ",
    email: "  TEST@EXAMPLE.COM  ",
    password: "Test-Password-2027",
  });

  assert.equal(result.displayName, "Test Candidate");
  assert.equal(result.email, "test@example.com");
});

test("Registration rejects passwords below 15 characters", () => {
  const result = registerFormSchema.safeParse({
    displayName: "Test Candidate",
    email: "candidate@example.com",
    password: "a".repeat(14),
  });

  assert.equal(result.success, false);
});

test("Registration rejects unexpected role fields", () => {
  const result = registerFormSchema.safeParse({
    displayName: "Test Candidate",
    email: "candidate@example.com",
    password: "Test-Password-2027",
    role: "ADMIN",
  });

  assert.equal(result.success, false);
});
