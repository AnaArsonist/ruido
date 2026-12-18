"use client";

import dynamic from "next/dynamic";
import { SoundControls } from "@/components/sound/sound-controls";
import styles from "./styles.module.css";

const Editor = dynamic(() => import("./editor").then((module) => module.Editor), {
  ssr: false,
  loading: () => <div className={styles.loading} />,
});

export function Playground() {
  return (
    <section className={styles.main}>
      <div className={styles.head}>
        <h1>Playground</h1>
        <p>Edit the cue and it re-renders as you type. Material and emphasis apply here too.</p>
      </div>
      <SoundControls />
      <Editor />
    </section>
  );
}
