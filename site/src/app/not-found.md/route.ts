import { notFound } from "@/content/markdown";

export const dynamic = "force-static";

export function GET() {
  return new Response(notFound, {
    status: 404,
    headers: { "Content-Type": "text/markdown; charset=utf-8", Vary: "Accept" },
  });
}
