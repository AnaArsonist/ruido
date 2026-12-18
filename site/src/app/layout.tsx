import type { Metadata, Viewport } from "next";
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

const TITLE = "ruido • Layered interaction sounds for the web";
const DESCRIPTION = "Interaction sounds built from layered tones, FM, noise and struck objects, synthesized live with Web Audio. Zero dependencies.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION, siteName: "ruido", type: "website" },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, creator: "@anahoward" },
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" data-theme="glass" className={paperMono.variable}>
      <body>
        <SoundProvider>
          <Shell>{children}</Shell>
        </SoundProvider>
      </body>
    </html>
  );
}
