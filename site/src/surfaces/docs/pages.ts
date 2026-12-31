type DocPage = { href: string; title: string; children?: DocPage[] };

export const SECTIONS: { title: string; pages: DocPage[] }[] = [
  {
    title: "Guide",
    pages: [
      { href: "/docs", title: "Introduction" },
      { href: "/docs/getting-started", title: "Getting started" },
      {
        href: "/docs/frameworks",
        title: "Frameworks",
        children: [
          { href: "/docs/frameworks#react", title: "React" },
          { href: "/docs/frameworks#react-native", title: "React Native" },
          { href: "/docs/frameworks#vue", title: "Vue" },
          { href: "/docs/frameworks#svelte", title: "Svelte" },
          { href: "/docs/frameworks#html", title: "HTML" },
        ],
      },
      { href: "/docs/cues", title: "Cues and emphasis" },
      { href: "/docs/binding", title: "Binding to the DOM" },
      { href: "/docs/themes", title: "Themes" },
      { href: "/docs/skill", title: "Agent skill" },
    ],
  },
  {
    title: "Sound design",
    pages: [
      { href: "/docs/making-cues", title: "Making cues" },
      { href: "/docs/layers", title: "Layers" },
      { href: "/docs/effects", title: "Effects" },
      { href: "/docs/writing-layers", title: "Writing layers and effects" },
      { href: "/docs/rendering", title: "Offline rendering" },
    ],
  },
];

export const ALL_PAGES = SECTIONS.flatMap(({ pages }) => pages);
