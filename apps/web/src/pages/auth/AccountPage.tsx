import { Navigate } from "react-router-dom";

import { Button } from "../../components/ui/Button";

import { useAuthStore } from "../../store/auth.store";

export function AccountPage() {
  const status = useAuthStore((state) => state.status);

  const user = useAuthStore((state) => state.user);

  const error = useAuthStore((state) => state.error);

  const busy = useAuthStore((state) => state.busy);

  const logout = useAuthStore((state) => state.logout);

  const refreshSession = useAuthStore((state) => state.refreshSession);

  function handleLogout() {
    void logout().catch(() => {
      // The store exposes logout errors.
    });
  }

  if (status === "checking") {
    return <p role="status">Checking your session...</p>;
  }

  if (status === "anonymous") {
    return <Navigate to="/login" replace />;
  }

  if (status === "unavailable") {
    return (
      <div className="auth-form">
        <h1>Session unavailable</h1>

        <p className="field-error" role="alert">
          {error}
        </p>

        <Button disabled={busy} onClick={handleLogout}>
          Sign out
        </Button>

        <Button
          variant="secondary"
          disabled={busy}
          onClick={() => {
            void refreshSession();
          }}
        >
          Retry session
        </Button>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="auth-form">
      <h1>Welcome, {user.displayName}</h1>

      <p className="muted">You are signed in to AlgoHire.</p>

      <div>
        <strong>Email address</strong>

        <p>{user.email}</p>
      </div>

      <div>
        <strong>Platform role</strong>

        <p>{user.platformRole}</p>
      </div>

      <Button
        variant="secondary"
        disabled={busy}
        onClick={() => {
          void refreshSession();
        }}
      >
        {busy ? "Checking..." : "Refresh session"}
      </Button>

      <Button disabled={busy} onClick={handleLogout}>
        Sign out
      </Button>
    </div>
  );
}
