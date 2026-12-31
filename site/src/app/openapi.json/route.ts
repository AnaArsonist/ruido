import { MARKDOWN_PATHS } from "@/content/markdown";
import { SITE_URL } from "@/content/site";

export const dynamic = "force-static";

const uri = { type: "string", format: "uri" };
const textResponse = (description: string, mediaType: string) => ({
  description,
  content: { [mediaType]: { schema: { type: "string" } } },
});

export function GET() {
  return Response.json({
    openapi: "3.1.0",
    info: {
      title: "ruido documentation",
      version: "1.0.0",
      description: "Read the documentation index and fetch individual pages. Sound synthesis runs in the browser.",
    },
    servers: [{ url: SITE_URL }],
    paths: {
      "/api": {
        get: {
          operationId: "listPages",
          summary: "List HTML and Markdown URLs for every page",
          responses: {
            200: {
              description: "Page index",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    required: ["pages"],
                    properties: {
                      pages: {
                        type: "array",
                        items: {
                          type: "object",
                          required: ["url", "markdown"],
                          properties: { url: uri, markdown: uri },
                        },
                      },
                    },
                  },
                },
              },
            },
            default: {
              description: "API error, including 404 for unknown API paths and 405 for writes to the index",
              content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } },
            },
          },
        },
      },
      "/llms.txt": {
        get: {
          operationId: "getAgentGuide",
          summary: "Read the guide for coding agents",
          responses: { 200: textResponse("Agent guide", "text/plain") },
        },
      },
      ...Object.fromEntries(MARKDOWN_PATHS.map((path) => [
        `/md/${path}`,
        {
          get: {
            operationId: `read_${path.replaceAll("/", "_").replaceAll("-", "_")}`,
            summary: `Read ${path === "index" ? "the homepage" : path} as Markdown`,
            responses: { 200: textResponse("Page content", "text/markdown") },
          },
        },
      ])),
    },
    components: {
      schemas: {
        ApiError: {
          type: "object",
          required: ["error"],
          properties: {
            error: {
              type: "object",
              required: ["code", "message", "hint"],
              properties: {
                code: { type: "string", enum: ["not_found", "method_not_allowed"] },
                message: { type: "string" },
                hint: { type: "string" },
              },
            },
          },
        },
      },
    },
  });
}
