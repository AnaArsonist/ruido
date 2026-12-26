import { SITE_URL } from "@/content/site";

export const dynamic = "force-static";

export function GET() {
  return Response.json(
    {
      error: {
        code: "not_found",
        message: "There is no page at this address.",
        hint: `ruido is a client-side library and this site has no API. Start from the docs at ${SITE_URL}/docs, and send Accept: text/markdown to read any page as Markdown.`,
      },
    },
    { status: 404, headers: { Vary: "Accept" } },
  );
}
