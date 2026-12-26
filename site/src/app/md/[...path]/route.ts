import { MARKDOWN_PATHS, markdown } from "@/content/markdown";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return MARKDOWN_PATHS.map((path) => ({ path: path.split("/") }));
}

export async function GET(_: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  return new Response(await markdown(path.join("/")), {
    headers: { "Content-Type": "text/markdown; charset=utf-8", Vary: "Accept" },
  });
}
