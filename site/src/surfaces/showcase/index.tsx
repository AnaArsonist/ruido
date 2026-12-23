"use client";

import { useEffect, useState } from "react";
import { SHOWCASE } from "@/content/showcase";
import { Clip } from "./clip";
import { Submit } from "./submit";
import styles from "./styles.module.css";

export function Showcase() {
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    const hide = () => {
      if (document.hidden) setActive(null);
    };
    document.addEventListener("visibilitychange", hide);
    return () => document.removeEventListener("visibilitychange", hide);
  }, []);

  return (
    <section aria-label="Showcase">
      <ul className={styles.grid} data-playing={active !== null || undefined}>
        {SHOWCASE.map((entry) => (
          <Clip
            key={entry.video}
            entry={entry}
            active={active === entry.video}
            onPlay={() => setActive(entry.video)}
            onStop={() => setActive((current) => (current === entry.video ? null : current))}
          />
        ))}
        <Submit />
      </ul>
    </section>
  );
}
