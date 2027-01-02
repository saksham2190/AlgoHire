import assert from "node:assert/strict";

import { test } from "node:test";

import { createAuthStore, type AuthApi } from "../src/store/auth.store";

import { ApiError } from "../src/services/api-client";

const user = {
  id: "test-user",

  email: "test@example.com",

  displayName: "Test User",

  platformRole: "USER" as const,
};

const token = {
  success: true as const,

  accessToken: "test-access-token",

  tokenType: "Bearer" as const,

  expiresIn: 900,
};

const credentials = {
  email: user.email,

  password: "Test-Password-2027",
};

function makeApi(overrides: Partial<AuthApi> = {}): AuthApi {
  return {
    loginAccount: async () => token,

    refreshAccessToken: async () => token,

    getCurrentUser: async () => user,

    logoutAccount: async () => undefined,

    ...overrides,
  };
}

function exclusive<T>(operation: () => Promise<T>): Promise<T> {
  return operation();
}

function makeStore(api = makeApi()) {
  return createAuthStore(api, exclusive, () => undefined);
}

test("Authentication store establishes a verified session", async () => {
  const store = makeStore();

  await store.getState().login(credentials);

  assert.equal(store.getState().status, "authenticated");

  assert.deepEqual(store.getState().user, user);

  assert.equal(store.getState().accessToken, token.accessToken);
});

test("Authentication store rejects invalid credentials", async () => {
  const store = makeStore(
    makeApi({
      loginAccount: async () => {
        throw new ApiError(401, "Invalid credentials");
      },
    }),
  );

  await assert.rejects(store.getState().login(credentials));

  assert.equal(store.getState().status, "anonymous");

  assert.equal(store.getState().accessToken, null);
});

test("Authentication store restores an existing session", async () => {
  const store = makeStore();

  const restored = await store.getState().refreshSession();

  assert.equal(restored, true);

  assert.equal(store.getState().status, "authenticated");
});

test("Concurrent refresh requests share one operation", async () => {
  let calls = 0;

  const store = makeStore(
    makeApi({
      refreshAccessToken: async () => {
        calls += 1;

        return token;
      },
    }),
  );

  await Promise.all([
    store.getState().refreshSession(),
    store.getState().refreshSession(),
    store.getState().refreshSession(),
  ]);

  assert.equal(calls, 1);
});

test("Expired session clears authentication state", async () => {
  const store = makeStore(
    makeApi({
      refreshAccessToken: async () => {
        throw new ApiError(401, "Session expired");
      },
    }),
  );

  const restored = await store.getState().refreshSession();

  assert.equal(restored, false);

  assert.equal(store.getState().status, "anonymous");

  assert.equal(store.getState().accessToken, null);
});

test("Logout clears the verified session", async () => {
  const store = makeStore();

  await store.getState().login(credentials);

  await store.getState().logout();

  assert.equal(store.getState().status, "anonymous");

  assert.equal(store.getState().user, null);

  assert.equal(store.getState().accessToken, null);
});

test("Failed logout is not reported as successful", async () => {
  const store = makeStore(
    makeApi({
      logoutAccount: async () => {
        throw new ApiError(0, "Network failure");
      },
    }),
  );

  await store.getState().login(credentials);

  await assert.rejects(store.getState().logout());

  assert.equal(store.getState().status, "unavailable");

  assert.equal(store.getState().accessToken, null);
});

test("Session invalidation clears local authentication", async () => {
  const store = makeStore();

  await store.getState().login(credentials);

  store.getState().invalidateSession();

  assert.equal(store.getState().status, "anonymous");

  assert.equal(store.getState().user, null);
});
