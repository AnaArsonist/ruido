import { pageMetadata, StructuredData } from "@/content/metadata";
import { Showcase } from "@/surfaces/showcase/index";

export const metadata = pageMetadata("/showcase", {
  title: "Interaction sound showcase • ruido",
  description: "Hover over a clip to hear how each site uses ruido for interaction sounds.",
});

export default function ShowcasePage() {
  return (
    <>
      <StructuredData metadata={metadata} />
      <Showcase />
    </>
  );
}
