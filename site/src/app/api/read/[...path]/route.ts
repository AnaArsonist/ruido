import { feedback, llms, llmsFull, PAGES } from "@/content/markdown";
import { SITE_URL } from "@/content/site";

export const dynamic = "force-static";
export const dynamicParams = false;

const documents = new Map<string, () => string | Promise<string>>([
  ["llms.txt", llms],
  ["llms-full.txt", llmsFull],
  ["feedback.md", () => feedback],
]);
for (const [path, read] of Object.entries(PAGES)) {
  documents.set(path === "/" ? "md/index" : `md${path}`, read);
}

export function generateStaticParams() {
  return Array.from(documents.keys(), (name) => ({ path: name.split("/") }));
}

export async function GET(_: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const name = (await params).path.join("/");
  const read = documents.get(name);
  if (!read) throw new Error(`Unknown document: ${name}`);
  const content = await read();
  return Response.json({
    url: `${SITE_URL}/${name}`,
    format: name.endsWith(".txt") ? "text/plain" : "text/markdown",
    content,
  }, { headers: { Vary: "Accept, User-Agent" } });
}
