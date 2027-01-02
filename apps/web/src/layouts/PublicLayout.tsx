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
        </div>
      </header>

      <main id="main-content" className="site-main">
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="container">© {new Date().getFullYear()} AlgoHire</div>
      </footer>
    </div>
  );
}
