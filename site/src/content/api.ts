import { SITE_URL } from "@/content/site";

export const MAX_QUERY_LENGTH = 200;

export function jsonNotFound() {
  return Response.json(
    {
      error: {
        code: "not_found",
        message: "There is no resource at this address.",
        hint: `Use GET ${SITE_URL}/api to find available pages and their Markdown URLs.`,
      },
    },
    { status: 404, headers: { Vary: "Accept" } },
  );
}

export function methodNotAllowed() {
  return Response.json(
    {
      error: {
        code: "method_not_allowed",
        message: "This resource is read-only.",
        hint: "Use GET to read the resource or HEAD to check its headers.",
      },
    },
    { status: 405, headers: { Allow: "GET, HEAD, OPTIONS" } },
  );
}
