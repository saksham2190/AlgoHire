import { ApiError } from "../../services/api-client";

const AUTH_LOCK_NAME = "algohire-auth-session";

const AUTH_CHANNEL_NAME = "algohire-auth-events";

export async function withAuthLock<T>(operation: () => Promise<T>): Promise<T> {
  if (typeof navigator === "undefined" || !navigator.locks) {
    throw new ApiError(503, "This browser does not support coordinated sessions.");
  }

  return navigator.locks.request(AUTH_LOCK_NAME, operation);
}

export function notifySessionChange(): void {
  if (typeof BroadcastChannel === "undefined") {
    return;
  }

  try {
    const channel = new BroadcastChannel(AUTH_CHANNEL_NAME);

    channel.postMessage("session-changed");

    channel.close();
  } catch {
    // Backend session validation remains authoritative.
  }
}

export function subscribeToSessionChanges(onChange: () => void): () => void {
  if (typeof BroadcastChannel === "undefined") {
    return () => undefined;
  }

  const channel = new BroadcastChannel(AUTH_CHANNEL_NAME);

  channel.onmessage = (event) => {
    if (event.data === "session-changed") {
      onChange();
    }
  };

  return () => channel.close();
}
