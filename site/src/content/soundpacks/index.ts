import type { Theme } from "@anaarsonist/ruido";
import { brass } from "./brass";
import { drop } from "./drop";
import { felt } from "./felt";
import { paper } from "./paper";
import { retro } from "./retro";

export interface Soundpack {
  slug: string;
  theme: Theme;
  accent: string;
}

export const SOUNDPACKS: Soundpack[] = [
  { slug: "paper", theme: paper, accent: "#e8dcc0" },
  { slug: "felt", theme: felt, accent: "#ff9fb2" },
  { slug: "brass", theme: brass, accent: "#f5d76e" },
  { slug: "drop", theme: drop, accent: "#7fe0d0" },
  { slug: "retro", theme: retro, accent: "#a6e87a" },
];
