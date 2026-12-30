# site

The ruido website: homepage, docs, playground and showcase. Next.js (app router) with MDX, [motion](https://motion.dev) and [torph](https://github.com/lochie/torph).

```sh
bun run site:dev   # from the repo root, http://localhost:3100
```

## Layout

```
src/
  app/                  routes, metadata, icons and one opengraph-image per page
    docs/               one MDX page per docs section
    playground/
    showcase/
  components/
    code/               code blocks, syntax highlighting, install and framework tabs
    layout/             the shell (header and footer), author card, pronunciation
    sound/              sound settings provider, controls, volume, waveforms
    ui/                 tabs, dropdown, squiggle underline, custom text caret
  content/              site constants, framework usage samples and showcase entries
  og/                   the Open Graph image template, logo and its fonts
  surfaces/             page-level compositions
    docs/               sidebar, pager and live demos used by the MDX pages
    homepage/           try-it demos and the cue grid
    playground/         studio, timeline, inspector, cue cards, pack bar, model and codegen
    showcase/           the grid of clips from sites that use ruido
  styles/globals.css    colour tokens and base styles
  mdx-components.tsx    how MDX renders code, headings and links
```

The site uses the library from the workspace, so run `bun run watch` (or `bun run dev` at the root) while changing `packages/ruido`.

## Markdown for agents

Every page has a Markdown version, built as a static file by `src/app/md/` and picked by the rewrites in `next.config.ts`, so no code runs on a page request. AI agents get it on the page's own URL when they send `Accept: text/markdown` or have a user agent on [agentside](https://useagentside.com)'s list, which is read at build time. Update the package and redeploy to pick up new agents. Anyone can read it by adding `.md` to the URL, such as `/docs/cues.md` or `/index.md`. `/llms-full.txt` has every page in one file.

The content comes from `src/content/markdown.ts`. Docs pages are converted from their MDX. The homepage, playground, showcase and soundpacks versions are written by hand, so update them when that copy changes. A new component in an MDX page needs a Markdown version there too, or the build fails.

## Adding to the showcase

Put the clip and the person's avatar in `public/showcase/` and add an entry to `src/content/showcase.ts`: the site's name and URL, the X handle, the avatar and video paths and an optional `poster` image. Clips show at 16:10 and need an audio track.
