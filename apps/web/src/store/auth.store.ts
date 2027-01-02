import { create } from "zustand";

import { ApiError } from "../services/api-client";

import {
  loginAccount,
  refreshAccessToken,
  getCurrentUser,
  logoutAccount,
} from "../features/auth/auth.api";

import { withAuthLock, notifySessionChange } from "../features/auth/auth-lock";

import type { AuthUser, TokenResponse } from "../features/auth/auth-response.schema";

import type { LoginFormInput } from "../features/auth/auth.schema";

type AuthStatus = "checking" | "authenticated" | "anonymous" | "unavailable";

export interface AuthApi {
  loginAccount: typeof loginAccount;
  refreshAccessToken: typeof refreshAccessToken;
  getCurrentUser: typeof getCurrentUser;
  logoutAccount: typeof logoutAccount;
}

type ExclusiveOperation = <T>(operation: () => Promise<T>) => Promise<T>;

interface AuthState {
  status: AuthStatus;

  user: AuthUser | null;

  accessToken: string | null;

  expiresAt: number | null;

  busy: boolean;

  error: string | null;

  login: (input: LoginFormInput) => Promise<void>;

  refreshSession: () => Promise<boolean>;

  logout: () => Promise<void>;

  invalidateSession: () => void;
}

const defaultApi: AuthApi = {
  loginAccount,
  refreshAccessToken,
  getCurrentUser,
  logoutAccount,
};

const emptySession = {
  user: null,
  accessToken: null,
  expiresAt: null,
};

function sessionData(token: TokenResponse, user: AuthUser) {
  return {
    user,

    accessToken: token.accessToken,

    expiresAt: Date.now() + token.expiresIn * 1000,
  };
}

function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return error.message;
  }

  return "Something went wrong. Please try again.";
}

export function createAuthStore(
  api: AuthApi = defaultApi,

  exclusive: ExclusiveOperation = withAuthLock,

  notify: () => void = notifySessionChange,
) {
  let generation = 0;

  let refreshInFlight: Promise<boolean> | null = null;

  function assertCurrent(version: number): void {
    if (version !== generation) {
      throw new ApiError(409, "Session changed. Please sign in again.");
    }
  }

  return create<AuthState>()((set, get) => ({
    ...emptySession,

    status: "checking",

    busy: false,

    error: null,

    async login(input) {
      if (get().busy || get().status === "authenticated") {
        throw new ApiError(409, "Another authentication operation is active.");
      }

      const version = ++generation;

      set({
        ...emptySession,
        status: "anonymous",
        busy: true,
        error: null,
      });

      try {
        await exclusive(async () => {
          assertCurrent(version);

          const token = await api.loginAccount(input);

          const user = await api.getCurrentUser(token.accessToken);

          assertCurrent(version);

          set({
            ...sessionData(token, user),
            status: "authenticated",
            error: null,
          });

          notify();
        });
      } catch (error) {
        if (version === generation) {
          set({
            ...emptySession,
            status: "anonymous",
            error: getErrorMessage(error),
          });
        }

        throw error;
      } finally {
        if (version === generation) {
          set({ busy: false });
        }
      }
    },

    refreshSession() {
      if (refreshInFlight) {
        return refreshInFlight;
      }

      if (get().busy) {
        return Promise.resolve(false);
      }

      const version = ++generation;

      const previousUserId = get().user?.id;

      set({
        busy: true,
        error: null,
      });

      const operation = (async () => {
        try {
          await exclusive(async () => {
            assertCurrent(version);

            const token = await api.refreshAccessToken();

            const user = await api.getCurrentUser(token.accessToken);

            assertCurrent(version);

            if (previousUserId && user.id !== previousUserId) {
              throw new ApiError(409, "Account changed. Please sign in again.");
            }

            set({
              ...sessionData(token, user),

              status: "authenticated",

              error: null,
            });
          });

          return version === generation;
        } catch (error) {
          if (version === generation) {
            const anonymous =
              error instanceof ApiError && (error.status === 401 || error.status === 409);

            set({
              ...emptySession,

              status: anonymous ? "anonymous" : "unavailable",

              error: anonymous ? null : getErrorMessage(error),
            });
          }

          return false;
        } finally {
          if (version === generation) {
            set({ busy: false });
          }
        }
      })();

      refreshInFlight = operation;

      void operation.then(() => {
        if (refreshInFlight === operation) {
          refreshInFlight = null;
        }
      });

      return operation;
    },

    async logout() {
      if (get().busy) {
        throw new ApiError(409, "Another authentication operation is active.");
      }

      const version = ++generation;

      set({
        ...emptySession,
        status: "checking",
        busy: true,
        error: null,
      });

      try {
        await exclusive(async () => {
          assertCurrent(version);

          await api.logoutAccount();

          assertCurrent(version);

          set({
            status: "anonymous",
            error: null,
          });

          notify();
        });
      } catch (error) {
        if (version === generation) {
          set({
            ...emptySession,

            status: "unavailable",

            error: "Server sign-out could not be confirmed. Please try signing out again.",
          });
        }

        throw error;
      } finally {
        if (version === generation) {
          set({ busy: false });
        }
      }
    },

    invalidateSession() {
      generation += 1;

      refreshInFlight = null;

      set({
        ...emptySession,

        status: "anonymous",

        busy: false,

        error: null,
      });
    },
  }));
}

export const useAuthStore = createAuthStore();
