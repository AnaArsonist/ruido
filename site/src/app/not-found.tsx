import type { Metadata } from "next";
import { PageNotFound } from "@/surfaces/not-found/index";

export const metadata: Metadata = {
  title: "Page not found • ruido",
  description: "There is no page at this address.",
};

export default function NotFound() {
  return <PageNotFound />;
}
