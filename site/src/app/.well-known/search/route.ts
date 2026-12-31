import { PAGES } from "@/content/markdown";
import { SITE_URL } from "@/content/site";
import { MAX_QUERY_LENGTH } from "@/content/api";

async function buildIndex() {
  return Promise.all(Object.entries(PAGES).map(async ([path, read]) => {
    const [heading, ...lines] = (await read()).split("\n");
    const title = heading.replace(/^# /, "");
    const body = lines.join("\n")
      .replace(/^\|[-: |]+\|$|^```\w*|^#+ /gm, "")
      .replace(/[`|]/g, " ")
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/\s+/g, " ").trim();
    return { title, body, url: new URL(path, SITE_URL).href };
  }));
}

let index: ReturnType<typeof buildIndex> | undefined;

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  const accept = request.headers.get("accept") ?? "";
  const json = accept.includes("application/json") && !/text\/(html|markdown|plain)/.test(accept);
  const headers = { "Content-Type": "text/markdown; charset=utf-8", Vary: "Accept" };
  if (!query || query.length > MAX_QUERY_LENGTH) {
    const message = `Provide a q parameter with 1 to ${MAX_QUERY_LENGTH} characters.`;
    const hint = "Try ?q=themes.";
    if (json) return Response.json({ error: { code: "invalid_query", message, hint } }, { status: 400, headers: { Vary: "Accept" } });
    return new Response(`${message} ${hint}\n`, { status: 400, headers });
  }

  if (!index || process.env.NODE_ENV === "development") {
    index = buildIndex().catch((error) => {
      index = undefined;
      throw error;
    });
  }
  const phrase = query.toLowerCase();
  const terms = [...new Set(phrase.split(/\s+/))];
  const matches = (await index).flatMap(({ title, url, body }) => {
    const name = title.toLowerCase();
    const text = body.toLowerCase();
    if (!terms.every((term) => name.includes(term) || text.includes(term))) return [];
    const score = terms.filter((term) => name.includes(term)).length * 2 + Number(text.includes(phrase));
    const start = name.includes(phrase) ? 0 : Math.max(0, text.indexOf(terms[0]) - 60);
    const excerpt = (start ? "…" : "") + body.slice(start, start + 240) + (body.length > start + 240 ? "…" : "");
    return [{ title, url, excerpt, score }];
  }).sort((a, b) => b.score - a.score);

  if (json) {
    const results = matches.map(({ title, url, excerpt }) => ({ title, url, excerpt }));
    return Response.json({ query, results }, { headers: { Vary: "Accept" } });
  }
  const results = matches.map(({ title, url, excerpt }) => `## [${title}](${url})\n\n${excerpt}`);
  return new Response(`# ruido search\n\n${results.join("\n\n") || "No matching pages. Try fewer words."}\n`, { headers });
}
