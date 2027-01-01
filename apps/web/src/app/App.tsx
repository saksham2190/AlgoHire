import { useEffect, useState } from "react";
import { healthResponseSchema } from "@algohire/contracts";

type ConnectionStatus = "checking" | "connected" | "disconnected";

function App() {
  const [status, setStatus] = useState<ConnectionStatus>("checking");

  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function checkConnection(): Promise<void> {
      try {
        const response = await fetch("/api/health", {
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error("API request failed");
        }

        const data: unknown = await response.json();

        const result = healthResponseSchema.safeParse(data);

        if (!result.success) {
          throw new Error("Invalid API response");
        }

        if (!controller.signal.aborted) {
          setStatus("connected");
        }
      } catch {
        if (!controller.signal.aborted) {
          setStatus("disconnected");
        }
      }
    }

    void checkConnection();

    return () => {
      controller.abort();
    };
  }, [attempt]);

  function handleRetry(): void {
    setStatus("checking");
    setAttempt((previous) => previous + 1);
  }

  return (
    <main className="page">
      <section className="card">
        <span className="brand">AlgoHire</span>

        <h1>Technical interviews, powered by AI.</h1>

        <p>An intelligent platform for technical assessments and coding interviews.</p>

        <div className="connection">
          <span className={`indicator ${status}`} />

          <span aria-live="polite">API Status: {status}</span>
        </div>

        <button type="button" disabled={status === "checking"} onClick={handleRetry}>
          Check connection
        </button>
      </section>
    </main>
  );
}

export default App;
