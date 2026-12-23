import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Metadata } from "next";
import { SOUNDPACKS } from "@/content/soundpacks/index";
import { Soundpacks } from "@/surfaces/soundpacks/index";

const DIRECTORY = join(process.cwd(), "src/content/soundpacks");

const sources: Record<string, string> = Object.fromEntries(
  await Promise.all(SOUNDPACKS.map(async ({ theme }) => [theme.name, await readFile(join(DIRECTORY, `${theme.name}.ts`), "utf8")] as const)),
);

export const metadata: Metadata = {
  title: "Soundpacks • ruido",
  description: "Extra themes for ruido: paper, felt, brass, drop and retro. Open a pack to hear every cue, then copy it for your project or your agent.",
};

export default function SoundpacksPage() {
  return <Soundpacks sources={sources} />;
}
