export type SearchEntry = { title: string; href: string; section: string; body: string };

export function headingId(title: string) {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function search(entries: SearchEntry[], query: string) {
  const phrase = query.trim().toLowerCase();
  const terms = phrase.split(/\s+/);
  return entries.flatMap((entry) => {
    const title = entry.title.toLowerCase();
    const context = entry.section.toLowerCase();
    const body = entry.body;
    if (!terms.every((word) => title.includes(word) || context.includes(word) || body.includes(word))) return [];
    const score = title === phrase ? 100 : title.startsWith(phrase) ? 80 : title.includes(phrase) ? 60 :
      terms.reduce((sum, word) => sum + (title.includes(word) ? 5 : context.includes(word) ? 2 : 1), 0)
      + (body.includes(phrase) ? 3 : 0);
    return [{ ...entry, score }];
  }).sort((a, b) => b.score - a.score).slice(0, 20);
}
