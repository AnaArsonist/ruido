import type { Metadata } from "next";
import { Showcase } from "@/surfaces/showcase/index";

export const metadata: Metadata = {
  title: "Showcase • ruido",
  description: "Sites that use ruido, with the sound on. Hover over a clip to hear it.",
};

export default function ShowcasePage() {
  return <Showcase />;
}
