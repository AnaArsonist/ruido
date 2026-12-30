import type { Theme } from "@anaarsonist/ruido";
import { acrylic } from "./acrylic";
import { brass } from "./brass";
import { drop } from "./drop";
import { felt } from "./felt";
import { paper } from "./paper";
import { retro } from "./retro";

export interface Soundpack {
  theme: Theme;
  accent: string;
}

export const SOUNDPACKS: Soundpack[] = [
  { theme: paper, accent: "#e8dcc0" },
  { theme: acrylic, accent: "#a9b8ff" },
  { theme: felt, accent: "#ff9fb2" },
  { theme: brass, accent: "#f5d76e" },
  { theme: drop, accent: "#7fe0d0" },
  { theme: retro, accent: "#a6e87a" },
];
