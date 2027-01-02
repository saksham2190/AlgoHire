import type { ZodType } from "zod";

type ApiPath = `/api/${string}`;

interface ApiRequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  token?: string;
  signal?: AbortSignal;
}

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);

    this.name = "ApiError";
    this.status = status;
  }
}

function getErrorMessage(status: number): string {
  switch (status) {
    case 400:
      return "Invalid request details";

    case 401:
      return "Authentication required";

    case 403:
      return "Access denied";

    case 404:
      return "Requested resource not found";

    case 409:
      return "Resource conflict";

    case 429:
      return "Too many requests. Please try again later.";

    default:
      return "Unable to process the request. Please try again.";
  }
}

export function createApiClient(fetcher: typeof fetch = fetch) {
  async function request(path: ApiPath, options: ApiRequestOptions = {}): Promise<Response> {
    const method = options.method ?? "GET";

    const headers = new Headers({
      Accept: "application/json",
    });

    if (method !== "GET") {
      headers.set("X-AlgoHire-Request", "1");
    }

    if (options.body !== undefined) {
      headers.set("Content-Type", "application/json");
    }

    if (options.token) {
      headers.set("Authorization", `Bearer ${options.token}`);
    }

    let response: Response;

    try {
      response = await fetcher(path, {
        method,
        headers,

        credentials: "same-origin",

        cache: "no-store",

        redirect: "error",

        ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),

        ...(options.signal ? { signal: options.signal } : {}),
      });
    } catch (error) {
      if (options.signal?.aborted) {
        throw error;
      }

      throw new ApiError(0, "Unable to connect to AlgoHire.");
    }

    if (!response.ok) {
      throw new ApiError(response.status, getErrorMessage(response.status));
    }

    return response;
  }

  async function requestJson<T>(
    path: ApiPath,
    schema: ZodType<T>,
    options: ApiRequestOptions = {},
  ): Promise<T> {
    const response = await request(path, options);

    let data: unknown;

    try {
      data = await response.json();
    } catch {
      throw new ApiError(502, "Invalid server response");
    }

    const result = schema.safeParse(data);

    if (!result.success) {
      throw new ApiError(502, "Unexpected server response format");
    }

    return result.data;
  }

  async function requestNoContent(path: ApiPath, options: ApiRequestOptions = {}): Promise<void> {
    const response = await request(path, options);

    if (response.status !== 204) {
      throw new ApiError(502, "Unexpected server response");
    }
  }

  return {
    requestJson,
    requestNoContent,
  };
}

export const apiClient = createApiClient();
