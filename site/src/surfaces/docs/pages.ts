type DocPage = { href: string; title: string };

export const SECTIONS: { title: string; pages: DocPage[] }[] = [
  {
    title: "Guide",
    pages: [
      { href: "/docs", title: "Getting started" },
      { href: "/docs/cues", title: "Cues and emphasis" },
      { href: "/docs/binding", title: "Binding to the DOM" },
      { href: "/docs/themes", title: "Themes" },
      { href: "/docs/frameworks", title: "Frameworks" },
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

export const ALL_PAGES = SECTIONS.flatMap((section) => section.pages);
