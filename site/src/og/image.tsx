import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export interface OgPage {
  title: string;
  section?: string;
}

const SIZE = { width: 1200, height: 630 };
const CONTENT_TYPE = "image/png";
const DIRECTORY = join(process.cwd(), "src/og");
const LOGO = { width: 780.368, height: 353.901 };
const HERO = { left: 200.56, top: 144.75 };
const MARK_WIDTH = 184;
const BACKGROUND = "#141414";
const TEXT = "#ffffff";
const MUTED = "#a3a3a3";

async function read() {
  const [logo, semibold, regular] = await Promise.all([
    readFile(join(DIRECTORY, "logo.svg"), "base64"),
    readFile(join(DIRECTORY, "fonts/Allo-Display-SemiBold.ttf")),
    readFile(join(DIRECTORY, "fonts/Allo-Display-Regular.ttf")),
  ]);
  return {
    logo: `data:image/svg+xml;base64,${logo}`,
    fonts: [
      { name: "Allo", data: semibold, weight: 600 as const, style: "normal" as const },
      { name: "Allo", data: regular, weight: 400 as const, style: "normal" as const },
    ],
  };
}

function Hero({ logo }: { logo: string }) {
  return (
    <div style={{ display: "flex", width: "100%", height: "100%", background: BACKGROUND }}>
      <img src={logo} alt="" width={LOGO.width} height={LOGO.height} style={{ position: "absolute", ...HERO }} />
    </div>
  );
}

function Card({ logo, page }: { logo: string; page: OgPage }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        width: "100%",
        height: "100%",
        padding: "84px 88px 80px",
        background: BACKGROUND,
        fontFamily: "Allo",
      }}
    >
      <img src={logo} alt="" width={MARK_WIDTH} height={(MARK_WIDTH * LOGO.height) / LOGO.width} />
      <div style={{ display: "flex", flexDirection: "column" }}>
        {page.section ? <div style={{ fontSize: 38, fontWeight: 400, color: MUTED }}>{page.section}</div> : null}
        <div
          style={{
            marginTop: 10,
            maxWidth: 1000,
            fontSize: 104,
            fontWeight: 600,
            lineHeight: 1.06,
            letterSpacing: "-0.02em",
            color: TEXT,
            textWrap: "balance",
          }}
        >
          {page.title}
        </div>
      </div>
    </div>
  );
}

export function createImage(page?: OgPage) {
  return {
    alt: page ? `ruido ${page.section ? `${page.section.toLowerCase()}: ` : ""}${page.title}` : "The ruido wordmark in white on a dark background, with a wavy blue underline.",
    size: SIZE,
    contentType: CONTENT_TYPE,
    async render() {
      const { logo, fonts } = await read();
      return new ImageResponse(page ? <Card logo={logo} page={page} /> : <Hero logo={logo} />, { ...SIZE, fonts });
    },
  };
}
