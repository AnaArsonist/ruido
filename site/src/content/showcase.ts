export interface ShowcaseEntry {
  name: string;
  site: string;
  handle: string;
  avatar?: string;
  video: string;
  poster?: string;
}

export const SHOWCASE: ShowcaseEntry[] = [
  {
    name: "teki.gg",
    site: "https://teki.gg",
    handle: "tekigg",
    avatar: "/showcase/teki.png",
    video: "/showcase/teki.mp4",
  },
];
