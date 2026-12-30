import { pageMetadata, StructuredData } from "@/content/metadata";
import { Homepage } from "@/surfaces/homepage/index";

export const metadata = pageMetadata("/", {
  title: "ruido • UI sound effects for the web",
  description: "Add UI sounds to React, Vue, Svelte or plain HTML. ruido uses Web Audio to play sounds in the browser without audio files or runtime dependencies.",
});

export default function Home() {
  return (
    <>
      <StructuredData metadata={metadata} />
      <Homepage />
    </>
  );
}
