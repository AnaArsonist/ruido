import { MARKDOWN_PATHS } from "@/content/markdown";
import { SITE_URL } from "@/content/site";

export function GET() {
  return Response.json({
    pages: MARKDOWN_PATHS.map((path) => ({
      url: path === "index" ? `${SITE_URL}/` : `${SITE_URL}/${path}`,
      markdown: `${SITE_URL}/md/${path}`,
    })),
  });
}

export {
  methodNotAllowed as POST,
  methodNotAllowed as PUT,
  methodNotAllowed as PATCH,
  methodNotAllowed as DELETE,
} from "@/content/api";
