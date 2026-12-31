import createMDX from "@next/mdx";
import { vercelRoutes } from "@usenotra/agentside/build";
import type { NextConfig } from "next";
import { ALL_PAGES } from "./src/surfaces/docs/pages";

const accepts = (type: string) => ({ type: "header" as const, key: "accept", value: `(.*)${type}(.*)` });
const MARKDOWN = accepts("text/markdown");
const SITE_URL = "https://ruido.ana.sh";

const PAGES = [
  { source: "/", name: "index" },
  ...["/playground", "/showcase", "/soundpacks", ...ALL_PAGES.map(({ href }) => href)].map((source) => ({ source, name: source.slice(1) })),
];

type Condition = { type: "header"; key: string; value: string };

// agentside knows which requests want Markdown: `Accept: text/markdown`, or the user agent of an AI agent that isn't a training crawler.
const AGENTS = vercelRoutes(["/"], { agents: { exclude: ["Cursor"] } }).routes.flatMap((route) => {
  const { has, missing = [] } = route as { has?: Condition[]; missing?: Condition[] };
  return has ? [{ has, missing: [...missing, { type: "header" as const, key: "rsc" }] }] : [];
});
if (AGENTS.length !== 2) throw new Error("agentside no longer returns one Accept rule and one user agent rule");

const nextConfig: NextConfig = {
  outputFileTracingIncludes: { "/.well-known/search": ["./src/app/docs/**/page.mdx"] },
  pageExtensions: ["ts", "tsx", "mdx"],
  transpilePackages: ["@anaarsonist/ruido"],
  redirects: async () => [
    ...["react", "vue", "svelte", "html"].map((id) => ({
      source: `/docs/frameworks/${id}`,
      destination: `/docs/frameworks#${id}`,
      permanent: true,
    })),
    { source: "/docs/frameworks/typescript", destination: "/docs/frameworks#html", permanent: true },
    { source: "/docs/react-ui-sounds", destination: "/docs/frameworks#react", permanent: true },
    { source: "/docs/custom-ui-sounds", destination: "/docs/making-cues", permanent: true },
    { source: "/docs/sonic-design-system", destination: "/docs", permanent: true },
  ],
  headers: async () =>
    PAGES.flatMap(({ source, name }) => [
      { source, headers: [{ key: "Link", value: `</${name}.md>; rel="alternate"; type="text/markdown"` }] },
      {
        source: `/${name}.md`,
        headers: [
          { key: "Link", value: `<${SITE_URL}${source}>; rel="canonical"` },
          { key: "X-Robots-Tag", value: "noindex" },
        ],
      },
    ]),
  rewrites: async () => ({
    beforeFiles: [
      ...["/llms.txt", "/llms-full.txt", "/feedback.md", ...PAGES.map(({ name }) => `/md/${name}`)].map((source) => ({
        source,
        has: [accepts("application/json")],
        missing: [accepts("text/html"), MARKDOWN, accepts("text/plain")],
        destination: `/api/read${source}`,
      })),
      ...PAGES.flatMap(({ source, name }) => [
        { source: `/${name}.md`, destination: `/md/${name}` },
        ...AGENTS.map((conditions) => ({ source, ...conditions, destination: `/md/${name}` })),
      ]),
    ],
    fallback: [
      { source: "/:path(.*\\.md)", destination: "/not-found.md" },
      { source: "/:path*", has: [MARKDOWN], destination: "/not-found.md" },
      { source: "/:path*", has: [accepts("application/json")], missing: [accepts("text/html")], destination: "/not-found.json" },
    ],
  }),
};

const withMDX = createMDX({ options: { remarkPlugins: [["remark-gfm"]] } });

export default withMDX(nextConfig);
