"use client";

import dynamic from "next/dynamic";
import styles from "./styles.module.css";

const Studio = dynamic(() => import("./studio").then((module) => module.Studio), {
  ssr: false,
  loading: () => <div className={styles.loading} />,
});

export function Playground() {
  return (
    <section aria-label="Playground">
      <Studio />
    </section>
  );
}
