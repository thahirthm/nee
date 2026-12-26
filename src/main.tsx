import React from "react";
import ReactDOM from "react-dom/client";
import { QueryClient, hydrate } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { getRouter } from "./router";
import "./styles.css";

declare global {
  interface Window {
    __PRERENDER_STATE__?: unknown;
  }
}

const queryClient = new QueryClient();
// Pages built by scripts/prerender.mjs carry the data they were rendered with,
// so the first client render matches the HTML instead of flashing "Loading…".
const prerenderState = window.__PRERENDER_STATE__;
if (prerenderState) hydrate(queryClient, prerenderState);

const router = getRouter({ queryClient });
const rootEl = document.getElementById("root")!;

const app = (
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>
);

// On prerendered pages, load the route first (data comes from the embedded
// state, so this is instant) and then render over the static HTML. The result
// is identical, so there is no "Loading…" flash.
if (prerenderState) {
  router.load().finally(() => ReactDOM.createRoot(rootEl).render(app));
} else {
  ReactDOM.createRoot(rootEl).render(app);
}
