import { Outlet } from "react-router-dom";

import "../styles/auth.css";

export function AuthLayout() {
  return (
    <section className="auth-section container">
      <div className="auth-card">
        <Outlet />
      </div>
    </section>
  );
}
