import { pageMetadata, StructuredData } from "@/content/metadata";
import { Playground } from "@/surfaces/playground/index";

export const metadata = pageMetadata("/playground", {
  title: "UI sound playground • ruido",
  description: "Make UI sounds in your browser. Drag layers onto a timeline, listen as you edit and copy the theme into your app.",
});

export default function PlaygroundPage() {
  return (
    <>
      <StructuredData metadata={metadata} />
      <Playground />
    </>
  );
}
