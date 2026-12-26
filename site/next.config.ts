import createMDX from "@next/mdx";
import type { NextConfig } from "next";
import { ALL_PAGES } from "./src/surfaces/docs/pages";

const accepts = (type: string) => ({ type: "header" as const, key: "accept", value: `(.*)${type}(.*)` });
const MARKDOWN = accepts("text/markdown");
const PAGES = ["/playground", "/showcase", "/soundpacks", ...ALL_PAGES.map(({ href }) => href)];

const nextConfig: NextConfig = {
  pageExtensions: ["ts", "tsx", "mdx"],
  transpilePackages: ["@anaarsonist/ruido"],
  headers: async () => [{ source: "/:path*", missing: [MARKDOWN], headers: [{ key: "Vary", value: "Accept" }] }],
  rewrites: async () => ({
    beforeFiles: [
      { source: "/", has: [MARKDOWN], destination: "/md/index" },
      ...PAGES.map((source) => ({ source, has: [MARKDOWN], destination: `/md${source}` })),
    ],
    afterFiles: [],
    fallback: [
      { source: "/:path*", has: [MARKDOWN], destination: "/not-found.md" },
      { source: "/:path*", has: [accepts("application/json")], missing: [accepts("text/html")], destination: "/not-found.json" },
    ],
  }),
};

const withMDX = createMDX({ options: { remarkPlugins: [["remark-gfm"]] } });

export default withMDX(nextConfig);
