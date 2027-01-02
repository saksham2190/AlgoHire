import { RouterProvider } from "react-router-dom";

import { AppProviders } from "./providers";

import { router } from "./router";

import { SessionBootstrap } from "../features/auth/SessionBootstrap";

function App() {
  return (
    <AppProviders>
      <SessionBootstrap />

      <RouterProvider router={router} />
    </AppProviders>
  );
}

export default App;
