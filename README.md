![ruido](.github/banner.png)

# ruido

[![npm version](https://img.shields.io/npm/v/@anaarsonist/ruido)](https://www.npmjs.com/package/@anaarsonist/ruido)
[![gzip size](https://img.shields.io/badge/gzip-~10KB-brightgreen)](https://www.npmjs.com/package/@anaarsonist/ruido)
[![license](https://img.shields.io/badge/license-MIT-blue)](https://github.com/AnaArsonist/ruido/blob/main/LICENSE)

ruido is a programmable sonic design system for the web.

Start with a theme or soundpack and give your site a signature sound. You write the sounds in code and the browser synthesises them live with Web Audio. No audio files, zero runtime dependencies.

**[Docs and playground →](https://ruido.ana.sh)**

```sh
bun add @anaarsonist/ruido
```

```ts
import { bind, play } from "@anaarsonist/ruido";

bind();
play("success", { emphasis: "strong" });
```

Every cue is a stack of layers (tones, FM voices, filtered noise, struck modal objects) with its own envelope, filter, modulation and pan. Layers, cues, effects and themes are all open: you build your own with the same API the built-ins use.

The full API is in the [package README](packages/ruido/README.md).

## Repository

| Path             | What it is                                                                        |
| ---------------- | --------------------------------------------------------------------------------- |
| `packages/ruido` | The library, published to npm as `@anaarsonist/ruido`.                            |
| `site`           | The website, docs and playground (Next.js). See [site/README.md](site/README.md). |
| `apps/demo`      | A bare Vite page for testing the library without the site.                        |

## Development

This repo uses [Bun](https://bun.com) workspaces.

```sh
bun install
bun run dev         # library in watch mode + site on http://localhost:3100
bun run test
bun run typecheck
bun run lint
bun run build       # library
bun run site:build  # library, then the site
bun run demo        # the Vite test page
```

## Credits

Ruido's structure follows [torph](https://github.com/lochie/torph): a small core, opt-in plugins at their own import paths, and thin framework adapters. Several sound-design ideas come from [Cuelume](https://github.com/danielwh2/cuelume) (MIT): the inharmonic mode ratios for struck bars, upper modes dying faster than the fundamental, the knock that drops into pitch, emphasis as arrangement rather than volume, and loudness-matched themes.

Made by [Ana](https://x.com/anahoward).

## License

MIT
