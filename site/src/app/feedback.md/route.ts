import { feedback } from "@/content/markdown";

export const dynamic = "force-static";

export function GET() {
  return new Response(feedback, { headers: { "Content-Type": "text/markdown; charset=utf-8", Vary: "Accept" } });
}
