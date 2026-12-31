import { MAX_QUERY_LENGTH } from "@/content/api";
import { MARKDOWN_PATHS } from "@/content/markdown";
import { SITE_URL } from "@/content/site";
import { ALL_PAGES } from "@/surfaces/docs/pages";

export const dynamic = "force-static";

const string = { type: "string" };
const uri = { type: "string", format: "uri" };
const object = (properties: Record<string, unknown>) => ({
  type: "object", properties, required: Object.keys(properties), additionalProperties: false,
});
const array = (items: unknown) => ({ type: "array", items });
const json = (schema: unknown) => ({ "application/json": { schema } });
const error = json({ $ref: "#/components/schemas/ApiError" });
const markdown = { "text/markdown": { schema: string } };

function document(operationId: string, summary: string, format = "text/markdown") {
  return {
    get: {
      operationId,
      summary,
      description: `${summary}. Send Accept: application/json for the document URL, format and full content. The default is ${format}.`,
      responses: {
        200: {
          description: "Complete document",
          content: {
            ...json(object({ url: uri, format: { type: "string", enum: [format] }, content: string })),
            [format]: { schema: string },
          },
        },
      },
    },
  };
}

export function GET() {
  const titles = new Map(ALL_PAGES.map(({ href, title }) => [href.slice(1), title]));
  titles.set("index", "homepage");
  return Response.json({
    openapi: "3.1.0",
    info: {
      title: "ruido documentation",
      version: "1.1.0",
      description: "Search and read the ruido documentation. Sound synthesis runs in the browser.",
    },
    servers: [{ url: SITE_URL }],
    paths: {
      "/api": {
        get: {
          operationId: "listPages",
          summary: "List HTML and Markdown URLs for every page",
          description: "Find the canonical page URL and direct Markdown URL for each public guide and example.",
          responses: {
            200: {
              description: "Page index",
              content: json(object({ pages: array(object({ url: uri, markdown: uri })) })),
            },
            default: { description: "Unknown API path or unsupported method", content: error },
          },
        },
      },
      "/.well-known/search": {
        get: {
          operationId: "searchPages",
          summary: "Search ruido documentation",
          description: "Find pages containing every search term. Send Accept: application/json for ranked results with excerpts, or read Markdown by default.",
          parameters: [{
            name: "q", in: "query", required: true,
            description: "Words to find in a title or page body, such as setTheme or button tap.",
            schema: { type: "string", minLength: 1, maxLength: MAX_QUERY_LENGTH, pattern: "\\S" },
          }],
          responses: {
            200: {
              description: "Matching pages in relevance order. An empty list means no matches.",
              content: {
                ...json(object({ query: string, results: array(object({ title: string, url: uri, excerpt: string })) })),
                ...markdown,
              },
            },
            400: { description: "Missing, blank or oversized query", content: { ...error, ...markdown } },
          },
        },
      },
      "/llms.txt": document("getAgentGuide", "Read usage guidance and documentation links", "text/plain"),
      "/llms-full.txt": document("getAllPages", "Read all pages in a single file", "text/plain"),
      "/feedback.md": document("getFeedbackGuide", "Find where and how to report a problem"),
      ...Object.fromEntries(MARKDOWN_PATHS.map((path) => [
        `/md/${path}`,
        document(`read_${path.replace(/[/-]/g, "_")}`, `Read the ruido ${titles.get(path) ?? path} page`),
      ])),
    },
    components: {
      schemas: {
        ApiError: object({
          error: object({
            code: { type: "string", enum: ["not_found", "method_not_allowed", "invalid_query"] },
            message: string,
            hint: string,
          }),
        }),
      },
    },
  });
}
