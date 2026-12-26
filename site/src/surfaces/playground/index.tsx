"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import styles from "./styles.module.css";

const Studio = dynamic(() => import("./studio").then((module) => module.Studio), {
  ssr: false,
  loading: () => <div className={styles.loading} />,
});

export function Playground() {
  return (
    <section aria-label="Playground">
      <h1 className="visually-hidden">Playground</h1>
      <noscript>
        <p className={styles.fallback}>
          The playground needs JavaScript. It is a visual editor for building a soundpack: drag tone, FM, noise and struck layers onto a timeline,
          shape the envelope, filter and effects of each cue, hear every change as you make it, then copy the finished theme into your app. To
          write the same cues in code, see <Link href="/docs/making-cues">Making cues</Link>, <Link href="/docs/layers">Layers</Link> and{" "}
          <Link href="/docs/themes">Themes</Link>.
        </p>
      </noscript>
      <Studio />
    </section>
  );
}
