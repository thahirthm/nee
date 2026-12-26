// Build-time renderer used by scripts/prerender.mjs. Not shipped to browsers.
import { renderToString } from "react-dom/server";
import { QueryClient, dehydrate } from "@tanstack/react-query";
import { RouterProvider, createMemoryHistory } from "@tanstack/react-router";
import { getRouter } from "./router";
import { SERVICES } from "./lib/services-data";
import { getBlogs } from "./lib/api";

type HeadTag = Record<string, string | undefined>;

export async function listRoutes(): Promise<string[]> {
  const router = getRouter();
  const staticPaths = Object.keys(router.routesByPath)
    .filter((p) => !p.includes("$"))
    .map((p) => (p.length > 1 ? p.replace(/\/$/, "") : p));
  const services = SERVICES.map((s) => `/services/${s.id}`);
  const blogs = await getBlogs();
  if (blogs.length === 0) {
    throw new Error("Blog API returned no posts; refusing to build a site without articles.");
  }
  const posts = blogs.map((b) => `/blog/${b.id}`);
  return [...new Set([...staticPaths, ...services, ...posts])];
}

export async function render(url: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  let html = "";
  let status = 200;

  // useQuery only registers its query during render, so render, fetch what was
  // registered, and render again until every query on the page has data.
  for (let pass = 0; pass < 4; pass++) {
    const router = getRouter({
      queryClient,
      history: createMemoryHistory({ initialEntries: [url] }),
    });
    await router.load();
    status = router.state.matches.some((m) => m.status === "notFound" || m.globalNotFound)
      ? 404
      : 200;
    html = renderToString(<RouterProvider router={router} />);

    const pending = queryClient
      .getQueryCache()
      .getAll()
      .filter((q) => q.state.status === "pending" && q.options.queryFn);
    if (pending.length === 0) {
      return { html, status, head: collectHead(router), state: dehydrate(queryClient) };
    }
    await Promise.all(pending.map((q) => queryClient.prefetchQuery(q.options as any)));
  }
  throw new Error(`Queries still pending after 4 render passes: ${url}`);
}

function collectHead(router: ReturnType<typeof getRouter>) {
  const meta: HeadTag[] = [];
  const links: HeadTag[] = [];
  for (const m of router.state.matches as any[]) {
    for (const tag of (m.meta ?? []) as HeadTag[]) if (tag) meta.push(tag);
    for (const tag of (m.links ?? []) as HeadTag[]) if (tag) links.push(tag);
  }
  // Deeper routes win: keep the last title and the last tag per name/property.
  const byKey = new Map<string, HeadTag>();
  for (const tag of meta) byKey.set(tag.title ? "title" : (tag.name ?? tag.property ?? tag.charSet ?? JSON.stringify(tag)), tag);
  const linkByKey = new Map<string, HeadTag>();
  for (const l of links) linkByKey.set(l.rel === "canonical" ? "canonical" : JSON.stringify(l), l);
  return { meta: [...byKey.values()], links: [...linkByKey.values()] };
}
