import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const source = fileURLToPath(new URL("../../packages/ruido/src", import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      { find: /^@anaarsonist\/ruido$/, replacement: `${source}/index.ts` },
      { find: /^@anaarsonist\/ruido\/(layers|effects|themes)$/, replacement: `${source}/$1/index.ts` },
      { find: /^@anaarsonist\/ruido\/(.*)$/, replacement: `${source}/$1.ts` },
    ],
  },
  server: { port: 5199 },
});
