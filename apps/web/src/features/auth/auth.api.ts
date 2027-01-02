import { apiClient } from "../../services/api-client";

import type { LoginFormInput, RegisterFormInput } from "./auth.schema";

import {
  registrationResponseSchema,
  tokenResponseSchema,
  currentUserResponseSchema,
} from "./auth-response.schema";

export function registerAccount(input: RegisterFormInput) {
  return apiClient.requestJson("/api/auth/register", registrationResponseSchema, {
    method: "POST",
    body: input,
  });
}

export function loginAccount(input: LoginFormInput) {
  return apiClient.requestJson("/api/auth/login", tokenResponseSchema, {
    method: "POST",
    body: input,
  });
}

export function refreshAccessToken() {
  return apiClient.requestJson("/api/auth/refresh", tokenResponseSchema, {
    method: "POST",
  });
}

export async function getCurrentUser(token: string) {
  const response = await apiClient.requestJson("/api/auth/me", currentUserResponseSchema, {
    token,
  });

  return response.user;
}

export function logoutAccount() {
  return apiClient.requestNoContent("/api/auth/logout", {
    method: "POST",
  });
}
