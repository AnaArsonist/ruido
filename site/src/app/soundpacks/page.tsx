import { pageMetadata, StructuredData } from "@/content/metadata";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { SOUNDPACKS } from "@/content/soundpacks/index";
import { Soundpacks } from "@/surfaces/soundpacks/index";

const DIRECTORY = join(process.cwd(), "src/content/soundpacks");

const sources: Record<string, string> = Object.fromEntries(
  await Promise.all(SOUNDPACKS.map(async ({ theme }) => [theme.name, await readFile(join(DIRECTORY, `${theme.name}.ts`), "utf8")] as const)),
);

export const metadata = pageMetadata("/soundpacks", {
  title: "UI soundpacks • ruido",
  description: "Listen to each UI sound in a ruido theme, then copy the TypeScript file into your project.",
});

export default function SoundpacksPage() {
  return (
    <>
      <StructuredData metadata={metadata} />
      <Soundpacks sources={sources} />
    </>
  );
}
