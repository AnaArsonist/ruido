import { PAGES } from "@/content/markdown";

export const dynamic = "force-static";
export const dynamicParams = false;

const fileName = (path: string) => (path === "/" ? "index" : path.slice(1));

export function generateStaticParams() {
  return Object.keys(PAGES).map((path) => ({ path: fileName(path).split("/") }));
}

export async function GET(_: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const name = (await params).path.join("/");
  const page = PAGES[name === "index" ? "/" : `/${name}`];
  if (!page) throw new Error(`No Markdown page is registered at ${name}`);
  return new Response(await page(), {
    headers: { "Content-Type": "text/markdown; charset=utf-8", Vary: "Accept, User-Agent" },
  });
}
