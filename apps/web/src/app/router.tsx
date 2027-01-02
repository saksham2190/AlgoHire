import { createBrowserRouter, Link } from "react-router-dom";

import { PublicLayout } from "../layouts/PublicLayout";

import { AuthLayout } from "../layouts/AuthLayout";

import { FoundationPage } from "../pages/public/FoundationPage";

import { LandingPage } from "../pages/public/LandingPage";

import { LoginPage } from "../pages/auth/LoginPage";

import { RegisterPage } from "../pages/auth/RegisterPage";

import { NotFoundPage } from "../pages/errors/NotFoundPage";

import { AccountPage } from "../pages/auth/AccountPage";
function RouteErrorPage() {
  return (
    <main className="foundation-section container">
      <div className="foundation-card">
        <h1>Something went wrong</h1>

        <p className="muted">Please return to the homepage and try again.</p>

        <Link to="/" className="button button--primary">
          Back to home
        </Link>
      </div>
    </main>
  );
}

export const router = createBrowserRouter([
  {
    path: "/",
    element: <PublicLayout />,
    errorElement: <RouteErrorPage />,

    children: [
      {
        index: true,
        element: <LandingPage />,
      },
      {
        path: "status",
        element: <FoundationPage />,
      },
      {
        element: <AuthLayout />,

        children: [
          {
            path: "login",
            element: <LoginPage />,
          },
          {
            path: "register",
            element: <RegisterPage />,
          },
          {
            path: "account",
            element: <AccountPage />,
          },
        ],
      },
      {
        path: "*",
        element: <NotFoundPage />,
      },
    ],
  },
]);
