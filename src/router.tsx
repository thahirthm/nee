import { QueryClient } from "@tanstack/react-query";
import { createRouter, type RouterHistory } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = (opts?: {
  queryClient?: QueryClient;
  history?: RouterHistory;
}) => {
  const queryClient = opts?.queryClient ?? new QueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    history: opts?.history,
    scrollRestoration: false,
  });

  return router;
};
