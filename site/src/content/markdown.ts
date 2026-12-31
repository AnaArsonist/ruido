import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { cues } from "@anaarsonist/ruido";
import { JOBS } from "@/content/cues";
import { USAGE } from "@/content/frameworks";
import { SHOWCASE } from "@/content/showcase";
import { AUTHOR, REPO_URL, SITE_URL } from "@/content/site";
import { SOUNDPACKS } from "@/content/soundpacks/index";
import { ALL_PAGES, SECTIONS } from "@/surfaces/docs/pages";

const SUMMARY = "ruido is a programmable sonic design system for the web. Start with a theme or soundpack and give your site a signature sound. The browser synthesises each UI sound live with Web Audio. No audio files, zero runtime dependencies.";
const INSTALL = "```sh\nnpm install @anaarsonist/ruido\n```";
const LANGUAGES: Record<string, string> = { React: "tsx", TypeScript: "ts", Vue: "vue", Svelte: "svelte" };

const usage = (title: (label: string) => string) => USAGE.map(({ label, code }) => `${title(label)}\n\n\`\`\`${LANGUAGES[label] ?? ""}\n${code}\n\`\`\``).join("\n\n");

const cueTable = ["| Cue | Job |", "| --- | --- |", ...cues.map((name) => `| \`${name}\` | ${JOBS[name]} |`)].join("\n");

const pageLinks = [
  ...ALL_PAGES.map(({ href, title }) => `- [${title}](${SITE_URL}${href})`),
  `- [Playground](${SITE_URL}/playground)`,
  `- [Soundpacks](${SITE_URL}/soundpacks)`,
  `- [Showcase](${SITE_URL}/showcase)`,
  `- [GitHub](${REPO_URL})`,
].join("\n");

const home = () => `# ruido

${SUMMARY}

## Install

${INSTALL}

## Usage

A cue is one sound for one job: a tap for a button, a keystroke in a field, a chord when something works. Your code names the cue and the theme decides how it sounds. Every theme ships the same eleven, so changing your site's sound never means touching the code that plays it.

${usage((label) => `### ${label}`)}

## Cues

${cueTable}

## Make your own

A cue is a few lines of code: layers with envelopes, a little random variation, an effect or two. Put your cues in a theme that extends a built-in, and any cue you leave out still plays. See [Making cues](${SITE_URL}/docs/making-cues) and [Themes](${SITE_URL}/docs/themes).

## Agent skill

A skill that teaches coding agents which cue fits which moment, how to turn a description into a sound, and which mistakes play nothing without an error.

\`\`\`sh
npx skills add AnaArsonist/ruido
\`\`\`

## Pages

${pageLinks}
`;

const playground = () => `# Playground

A visual editor for building a ruido soundpack: drag tone, FM, noise and struck layers onto a timeline, shape each cue, hear every change, then copy the theme into your app. It runs in the browser at ${SITE_URL}/playground and needs JavaScript.

To write the same cues in code:

- [Making cues](${SITE_URL}/docs/making-cues)
- [Layers](${SITE_URL}/docs/layers)
- [Effects](${SITE_URL}/docs/effects)
- [Themes](${SITE_URL}/docs/themes)
`;

const showcase = () => `# Showcase

Sites that use ruido for their interaction sounds.

${SHOWCASE.map(({ name, site, handle, video }) => `- [${name}](${site}) by [@${handle}](https://x.com/${handle}) ([clip](${SITE_URL}${video}))`).join("\n")}

Using ruido? Send a clip to [${AUTHOR.name}](${AUTHOR.url}).
`;

const soundpacks = () => `# Soundpacks

Extra themes for ruido. Each one is a single TypeScript file: save it in your project, then pass the theme to \`setTheme()\` once at startup.

${SOUNDPACKS.map(({ theme }) => `- [${theme.name}](https://raw.githubusercontent.com/AnaArsonist/ruido/main/site/src/content/soundpacks/${theme.name}.ts)`).join("\n")}

\`\`\`ts
import { setTheme } from "@anaarsonist/ruido";
import { paper } from "./paper";

setTheme(paper);
\`\`\`

See [Themes](${SITE_URL}/docs/themes).
`;

const FENCE = /(^```[\s\S]*?^```$)/m;

function prose(source: string): string {
  return source
    .replace(/^import .*\n/gm, "")
    .replace(/^export const metadata = pageMetadata\(.*\{[\s\S]*?^\}\);\n/m, "")
    .replace(/^<StructuredData metadata=\{metadata\} \/>$/m, "")
    .replace(/^<DemoRow>[\s\S]*?^<\/DemoRow>\n/gm, "")
    .replace(/^<EmphasisRow .*\/>\n/gm, "")
    .replace(/^<Install \/>$/m, () => INSTALL)
    .replace(/^<CueTable \/>$/m, () => cueTable)
    .replaceAll("](/", `](${SITE_URL}/`);
}

const readDoc = (href: string) => readFile(join(process.cwd(), "src/app", href, "page.mdx"), "utf8");

async function describe(href: string): Promise<string> {
  const description = /^  description:\s*"([^"]+)",$/m.exec(await readDoc(href))?.[1];
  if (!description) throw new Error(`${href} has no description in its metadata`);
  return description;
}

async function doc(href: string): Promise<string> {
  const source = await readDoc(href);
  const parts = source.split(FENCE).map((part) => {
    if (part.startsWith("```")) return part;
    const text = prose(part);
    const component = text.split(FENCE).find((piece) => !piece.startsWith("```") && /^\s*<\/?[A-Z]/m.test(piece));
    if (component) throw new Error(`${href} uses a component with no Markdown version: ${component.trim()}`);
    return text;
  });
  return `${parts.join("").replace(/\n{3,}/g, "\n\n").trim()}\n`;
}

export const PAGES: Record<string, () => string | Promise<string>> = {
  "/": home,
  "/playground": playground,
  "/showcase": showcase,
  "/soundpacks": soundpacks,
  ...Object.fromEntries(ALL_PAGES.map(({ href }) => [href, () => doc(href)])),
};

export const MARKDOWN_PATHS = Object.keys(PAGES).map((path) => (path === "/" ? "index" : path.slice(1)));

export const notFound = `# Page not found

There is no page at this address on ${SITE_URL}. These are the pages that exist:

${pageLinks}
`;

export async function llms(): Promise<string> {
  const sections = await Promise.all(
    SECTIONS.map(async ({ title, pages }) => {
      const links = await Promise.all(pages.map(async (page) => `- [${page.title}](${SITE_URL}${page.href}): ${await describe(page.href)}`));
      return `## ${title}\n\n${links.join("\n")}`;
    }),
  );

  return `# ruido

> ${SUMMARY}

## When to use this

Use ruido for short UI sounds in a web app, such as a button tap, a toggle or confirmation that a save finished. The browser generates the sound locally. For music or recorded speech, use a media player.

Install with \`npm install @anaarsonist/ruido\`. Import \`bind\` and \`play\` from \`@anaarsonist/ruido\`. Call \`bind()\` once in the browser and add \`data-ruido="tap"\` to a button. Call \`play("success")\` after a save succeeds. Use the [framework adapters](${SITE_URL}/docs/frameworks) for React, Vue or Svelte.

## Reading the documentation

Add \`.md\` to the URL of any page below to read it as Markdown, or send \`Accept: text/markdown\`. Every page in one file: [llms-full.txt](${SITE_URL}/llms-full.txt)

Search the site with \`GET ${SITE_URL}/.well-known/search?q={query}\`. URL-encode the query, for example [play a cue](${SITE_URL}/.well-known/search?q=play%20a%20cue).

For a JSON list of pages and direct Markdown URLs, use the [page index](${SITE_URL}/api). Request \`Accept: application/json\` on the direct Markdown URLs, search endpoint or agent files for structured results. See the [OpenAPI specification](${SITE_URL}/openapi.json).

Coding agents can install a skill for wiring and designing sounds: \`npx skills add AnaArsonist/ruido\`

${sections.join("\n\n")}

## More

- [Feedback](${SITE_URL}/feedback.md) explains how to report bugs and documentation gaps.
- [Soundpacks](${SITE_URL}/soundpacks): Extra themes, each a single TypeScript file to copy into a project.
- [Playground](${SITE_URL}/playground): A visual editor for building a soundpack.
- [Showcase](${SITE_URL}/showcase): Sites that use ruido.
- [GitHub](${REPO_URL}): Source code and the package README.
`;
}

export async function llmsFull(): Promise<string> {
  const pages = await Promise.all(Object.entries(PAGES).map(async ([path, page]) => `Source: ${new URL(path, SITE_URL)}\n\n${(await page()).trim()}`));
  return `${pages.join("\n\n---\n\n")}\n`;
}

export const feedback = `# ruido feedback

## Where to send it

Search [GitHub Issues](${REPO_URL}/issues) for an existing report. With the user's permission, add useful details there or open a new issue. If you cannot post, give the user a draft.

## What we want to hear about

Report unexpected sounds or silence in the library, broken examples in the [docs](${SITE_URL}/docs), problems in the [playground](${SITE_URL}/playground) or responses that disagree with the [API specification](${SITE_URL}/openapi.json).

## What to include

Describe the goal, the smallest steps to reproduce it, the expected result and what actually happened. Include the relevant URL or function, ruido version, browser and framework where applicable. Remove secrets, private data and proprietary code.

## What happens next

Reports are public. Follow the issue on GitHub for questions, workarounds and updates.
`;
