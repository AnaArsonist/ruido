import type { Metadata } from "next";
import { Playground } from "@/surfaces/playground/index";

export const metadata: Metadata = {
  title: "Playground • ruido",
  description: "Build a soundpack: drag layers onto a timeline, shape each cue, and copy the theme into your app.",
};

export default function PlaygroundPage() {
  return <Playground />;
}
