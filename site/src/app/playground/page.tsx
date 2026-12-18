import type { Metadata } from "next";
import { Playground } from "@/surfaces/playground/index";

export const metadata: Metadata = {
  title: "Playground • ruido",
  description: "Build a cue from layers and effects and hear it as you type.",
};

export default function PlaygroundPage() {
  return <Playground />;
}
