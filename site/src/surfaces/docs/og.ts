import { createImage } from "@/og/image";
import { ALL_PAGES } from "./pages";

export function docsImage(href: string) {
  const page = ALL_PAGES.find((entry) => entry.href === href);
  if (!page) throw new Error(`No docs page is registered at ${href}`);
  return createImage({ section: "Docs", title: page.title });
}
