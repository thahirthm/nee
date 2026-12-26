// Runs after `vite build`: renders every page to static HTML so search engines
// and AI tools receive the full content without running JavaScript.
//   dist/index.html, dist/about.html, dist/blog/16.html, ...  (served with cleanUrls)
//   dist/404.html     plain app shell, served with HTTP 404 for unknown addresses
//   dist/sitemap.xml  generated from the same page list
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const SITE_URL = "https://www.nkefloors.com";
const root = resolve(import.meta.dirname, "..");
const dist = join(root, "dist");

const { render, listRoutes } = await import(
  pathToFileURL(join(root, "dist-ssr", "entry-server.js")).href
);

const shell = await readFile(join(dist, "index.html"), "utf8");
await writeFile(join(dist, "404.html"), shell);

const escapeAttr = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escapeText = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const attrs = (tag) =>
  Object.entries(tag)
    .filter(([, v]) => v != null)
    .map(([k, v]) => `${k === "charSet" ? "charset" : k}="${escapeAttr(v)}"`)
    .join(" ");

function buildPage(url, { html, head, state }) {
  let page = shell;
  const titleTag = head.meta.find((t) => t.title);
  if (titleTag) {
    page = page.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeText(titleTag.title)}</title>`);
  }
  const extra = [
    ...head.meta.filter((t) => !t.title).map((t) => `<meta ${attrs(t)} />`),
    ...head.links
      .map((l) => (l.rel === "canonical" ? { ...l, href: new URL(l.href, SITE_URL).href } : l))
      .map((l) => `<link ${attrs(l)} />`),
  ];
  if (!head.links.some((l) => l.rel === "canonical")) {
    extra.push(`<link rel="canonical" href="${SITE_URL}${url === "/" ? "/" : url}" />`);
  }
  // JSON in a <script> must not contain "</script>" or similar; escape "<".
  const json = JSON.stringify(state).replace(/</g, "\\u003c");
  page = page.replace("</head>", `    ${extra.join("\n    ")}\n  </head>`);
  page = page.replace(
    '<div id="root"></div>',
    `<div id="root">${html}</div>\n    <script>window.__PRERENDER_STATE__=${json}</script>`,
  );
  return page;
}

const routes = await listRoutes();
const failures = [];
for (const url of routes) {
  try {
    const result = await render(url);
    if (result.status !== 200) throw new Error(`rendered with status ${result.status}`);
    const file = url === "/" ? "index.html" : `${url.slice(1)}.html`;
    await mkdir(dirname(join(dist, file)), { recursive: true });
    await writeFile(join(dist, file), buildPage(url, result));
    console.log(`prerendered ${url} -> ${file}`);
  } catch (err) {
    failures.push(url);
    console.error(`FAILED ${url}: ${err?.stack || err}`);
  }
}
if (failures.length) {
  console.error(`Prerender failed for ${failures.length} page(s); stopping the build.`);
  process.exit(1);
}

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${routes.map((u) => `  <url><loc>${SITE_URL}${u === "/" ? "/" : u}</loc></url>`).join("\n")}
</urlset>
`;
await writeFile(join(dist, "sitemap.xml"), sitemap);
console.log(`sitemap.xml written with ${routes.length} URLs`);
