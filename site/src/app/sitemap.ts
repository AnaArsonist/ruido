import type { MetadataRoute } from "next";
import { SITE_URL } from "@/content/site";
import { ALL_PAGES } from "@/surfaces/docs/pages";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", ...ALL_PAGES.map(({ href }) => href), "/playground", "/soundpacks", "/showcase"].map((path) => ({
    url: new URL(path, SITE_URL).href,
  }));
}
