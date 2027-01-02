import { useQuery } from "@tanstack/react-query";

import { healthResponseSchema } from "@algohire/contracts";

import { Button } from "../../components/ui/Button";

export function FoundationPage() {
  const { isFetching, isSuccess, refetch } = useQuery({
    queryKey: ["api", "health"],

    queryFn: async ({ signal }) => {
      const response = await fetch("/api/health", {
        signal,
      });

      if (!response.ok) {
        throw new Error("API unavailable");
      }

      const data: unknown = await response.json();

      return healthResponseSchema.parse(data);
    },

    retry: false,
    staleTime: 0,
  });

  const status = isFetching ? "checking" : isSuccess ? "connected" : "disconnected";

  return (
    <section className="foundation-section container">
      <div className="foundation-card">
        <h1>Technical interviews, powered by AI.</h1>

        <p className="muted">
          AlgoHire is building an intelligent platform for technical assessments and coding
          interviews.
        </p>

        <div className="connection" aria-live="polite">
          <span className={`indicator indicator--${status}`} aria-hidden="true" />

          <span>API Status: {status}</span>
        </div>

        <Button
          variant="secondary"
          disabled={isFetching}
          onClick={() => {
            void refetch();
          }}
        >
          {isFetching ? "Checking..." : "Check connection"}
        </Button>
      </div>
    </section>
  );
}
