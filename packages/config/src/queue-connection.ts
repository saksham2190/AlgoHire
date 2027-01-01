type ConnectionMode = "producer" | "worker";

export function createQueueConnection(redisUrl: string | undefined, mode: ConnectionMode) {
  if (!redisUrl) {
    throw new Error("REDIS_URL is required");
  }

  const url = new URL(redisUrl);

  if (!["redis:", "rediss:"].includes(url.protocol)) {
    throw new Error("Invalid Redis connection protocol");
  }

  const database = Number(url.pathname.slice(1) || "0");

  if (!Number.isSafeInteger(database) || database < 0) {
    throw new Error("Invalid Redis database index");
  }

  return {
    host: url.hostname.replace(/^\[|\]$/g, ""),

    port: Number(url.port || 6379),

    db: database,

    ...(url.username ? { username: decodeURIComponent(url.username) } : {}),

    ...(url.password ? { password: decodeURIComponent(url.password) } : {}),

    ...(url.protocol === "rediss:" ? { tls: {} } : {}),

    connectTimeout: 5000,

    maxRetriesPerRequest: mode === "worker" ? null : 1,

    enableOfflineQueue: mode === "worker",

    ...(mode === "producer" ? { commandTimeout: 5000 } : {}),

    retryStrategy(attempt: number) {
      if (mode === "producer" && attempt > 3) {
        return null;
      }

      return Math.min(attempt * 200, 2000);
    },
  };
}
