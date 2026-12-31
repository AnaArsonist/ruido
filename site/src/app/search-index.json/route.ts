import { PAGES } from "@/content/markdown";
import { headingId, type SearchEntry } from "@/content/search";

export const dynamic = "force-static";

export async function GET() {
  const pages = await Promise.all(Object.entries(PAGES).map(async ([path, read]) => {
    const source = (await read()).replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
    const docs = path.startsWith("/docs");
    const blocks = docs ? source.split(/(?=^#{2,3} )/m) : [source];
    const page = source.split("\n", 1)[0].replace(/^# /, "");
    return blocks.map((block, i): SearchEntry => {
      const [heading, ...lines] = block.split("\n");
      const title = heading.replace(/^#+ /, "").replaceAll("`", "");
      return {
        title: path === "/" ? "Home" : title,
        href: i ? `${path}#${headingId(title)}` : path,
        section: i ? page : docs ? "Docs" : "ruido",
        body: lines.join(" ").toLowerCase().replace(/\s+/g, " ").trim(),
      };
    });
  }));
  return Response.json(pages.flat());
}
