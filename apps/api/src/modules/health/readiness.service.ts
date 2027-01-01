import type { DependencyStatus, ReadinessResponse } from "@algohire/contracts";

export interface ReadinessChecks {
  postgres: () => Promise<void>;
  redis: () => Promise<void>;
}

export type ReadinessProbe = () => Promise<ReadinessResponse>;

function createDependencyCheck(check: () => Promise<void>, timeoutMs: number) {
  let pending: Promise<DependencyStatus> | undefined;

  return async (): Promise<DependencyStatus> => {
    if (!pending) {
      pending = Promise.resolve()
        .then(check)
        .then(
          () => "up" as const,
          () => "down" as const,
        )
        .finally(() => {
          pending = undefined;
        });
    }

    let timer: ReturnType<typeof setTimeout> | undefined;

    const deadline = new Promise<DependencyStatus>((resolve) => {
      timer = setTimeout(() => resolve("down"), timeoutMs);
    });

    try {
      return await Promise.race([pending, deadline]);
    } finally {
      if (timer !== undefined) {
        clearTimeout(timer);
      }
    }
  };
}

export function createReadinessProbe(checks: ReadinessChecks, timeoutMs = 1500): ReadinessProbe {
  const checkPostgres = createDependencyCheck(checks.postgres, timeoutMs);

  const checkRedis = createDependencyCheck(checks.redis, timeoutMs);

  return async (): Promise<ReadinessResponse> => {
    const [postgres, redis] = await Promise.all([checkPostgres(), checkRedis()]);

    return {
      status: postgres === "up" && redis === "up" ? "ready" : "not_ready",

      checks: {
        postgres,
        redis,
      },

      timestamp: new Date().toISOString(),
    };
  };
}
