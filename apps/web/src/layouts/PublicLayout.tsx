import { Link, Outlet } from "react-router-dom";

export function PublicLayout() {
  return (
    <div className="site-layout">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>

      <header className="site-header">
        <div className="container header-content">
          <Link to="/" className="brand">
            <span className="brand-mark" aria-hidden="true">
              AH
            </span>

            <span>AlgoHire</span>
          </Link>

          <nav className="public-navigation" aria-label="Main navigation">
            <a href="/#platform">Platform</a>

            <a href="/#workflow">How it works</a>
          </nav>
        </div>
      </header>

      <main id="main-content" className="site-main" tabIndex={-1}>
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="container footer-content">
          <span>© {new Date().getFullYear()} AlgoHire</span>

          <Link to="/status">API connectivity</Link>
        </div>
      </footer>
    </div>
  );
}
