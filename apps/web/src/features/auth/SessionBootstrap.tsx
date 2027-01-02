import { useEffect } from "react";

import { useQueryClient } from "@tanstack/react-query";

import { useAuthStore } from "../../store/auth.store";

import { subscribeToSessionChanges } from "./auth-lock";

export function SessionBootstrap() {
  const queryClient = useQueryClient();

  const status = useAuthStore((state) => state.status);

  const expiresAt = useAuthStore((state) => state.expiresAt);

  const busy = useAuthStore((state) => state.busy);

  const userId = useAuthStore((state) => state.user?.id);

  const refreshSession = useAuthStore((state) => state.refreshSession);

  const invalidateSession = useAuthStore((state) => state.invalidateSession);

  useEffect(() => {
    if (useAuthStore.getState().status === "checking") {
      void refreshSession();
    }
  }, [refreshSession]);

  useEffect(() => {
    return subscribeToSessionChanges(invalidateSession);
  }, [invalidateSession]);

  useEffect(() => {
    queryClient.removeQueries({
      queryKey: ["private"],
    });
  }, [queryClient, userId]);

  useEffect(() => {
    if (status !== "authenticated" || expiresAt === null || busy) {
      return;
    }

    const refreshAt = expiresAt - 60_000;

    const timer = window.setTimeout(
      () => {
        void refreshSession();
      },
      Math.max(1000, refreshAt - Date.now()),
    );

    function handleVisibilityChange() {
      if (document.visibilityState === "visible" && Date.now() >= refreshAt) {
        void refreshSession();
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.clearTimeout(timer);

      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [status, expiresAt, busy, refreshSession]);

  return null;
}
