import { Link } from "react-router-dom";

export function NotFoundPage() {
  return (
    <section className="foundation-section container">
      <div className="foundation-card">
        <p className="error-code">404</p>

        <h1>Page not found</h1>

        <p className="muted">The page you are looking for does not exist.</p>

        <Link to="/" className="button button--primary">
          Back to home
        </Link>
      </div>
    </section>
  );
}
