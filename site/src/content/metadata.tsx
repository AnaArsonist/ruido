import type { Metadata } from "next";
import { AUTHOR, REPO_URL, SITE_URL, VERSION } from "./site";

const keywords = ["UI sound effects", "Web Audio", "UI sound library"];

export function pageMetadata(path: string, { title, description }: { title: string; description: string }) {
  const canonical = new URL(path, SITE_URL).href;
  return {
    title,
    description,
    ...(path === "/" && { keywords }),
    alternates: { canonical },
    openGraph: {
      title, description, url: canonical, siteName: "ruido",
      type: path.startsWith("/docs") ? "article" : "website",
    },
    twitter: { card: "summary_large_image", creator: "@anahoward", title, description },
  } satisfies Metadata;
}

export function StructuredData({ metadata }: { metadata: ReturnType<typeof pageMetadata> }) {
  const { title, description, alternates: { canonical: url } } = metadata;
  const path = new URL(url).pathname;
  const docs = path.startsWith("/docs");
  const name = title.replace(/ • ruido$/, "");
  const author = {
    "@type": "Person",
    "@id": SITE_URL + "/#author",
    name: AUTHOR.name,
    description: "Creator of ruido, a library for building UI sounds with Web Audio.",
    url: AUTHOR.url,
    sameAs: [AUTHOR.url, "https://github.com/AnaArsonist"],
  };
  const website = { "@type": "WebSite", "@id": SITE_URL + "/#website", name: "ruido", url: SITE_URL };
  const library = {
    "@type": "SoftwareSourceCode",
    "@id": SITE_URL + "/#ruido",
    name: "ruido",
    keywords,
    identifier: "@anaarsonist/ruido",
    url: SITE_URL,
    codeRepository: REPO_URL,
    programmingLanguage: "TypeScript",
    runtimePlatform: "Web Audio API",
    version: VERSION,
    license: REPO_URL + "/blob/main/LICENSE",
    author,
  };
  const crumbs = [
    { name: "ruido", item: SITE_URL + "/" },
    ...(docs && path !== "/docs" ? [{ name: "Documentation", item: SITE_URL + "/docs" }] : []),
    { name, item: url },
  ];
  const page = {
    "@type": docs ? "TechArticle" : "WebPage",
    name, description, url,
    isPartOf: { "@id": website["@id"] },
    about: { "@id": library["@id"] },
    ...(docs && { headline: name, author }),
  };
  const graph = [website, library, page];
  const breadcrumbs = {
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, i) => ({ "@type": "ListItem", position: i + 1, ...crumb })),
  };
  const data = { "@context": "https://schema.org", "@graph": path === "/" ? graph : [...graph, breadcrumbs] };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
