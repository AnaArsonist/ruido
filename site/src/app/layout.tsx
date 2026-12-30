import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import type { ReactNode } from "react";
import { Shell } from "@/components/layout/shell";
import { SoundProvider } from "@/components/sound/sound-settings";
import { SITE_URL } from "@/content/site";
import "allo-font/allo.css";
import "@/styles/globals.css";
import { paperMono } from "./fonts";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#141414",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "ruido • Signature interaction sounds for the web",
  description: "Every space on the web deserves its own sound. Program yours from tones, FM, noise and struck objects, synthesized live with Web Audio. Zero dependencies.",
  openGraph: { siteName: "ruido", type: "website" },
  twitter: { card: "summary_large_image", creator: "@anahoward" },
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" data-theme="plastic" className={paperMono.variable}>
      <body>
        <SoundProvider>
          <Shell>{children}</Shell>
        </SoundProvider>
        <Analytics />
      </body>
    </html>
  );
}
