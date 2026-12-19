"use client";

import dynamic from "next/dynamic";
import styles from "./styles.module.css";

const Studio = dynamic(() => import("./studio").then((module) => module.Studio), {
  ssr: false,
  loading: () => <div className={styles.loading} />,
});

export function Playground() {
  return (
    <section className={styles.main}>
      <div className={styles.head}>
        <h1>Playground</h1>
        <p>
          Build a soundpack. Each card is a cue: drag parts onto its timeline to shape it, then copy the pack, a theme of your own,
          into your app.
        </p>
      </div>
      <Studio />
    </section>
  );
}
