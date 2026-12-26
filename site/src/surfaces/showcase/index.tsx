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
      <h1 className="visually-hidden">Showcase</h1>
      <p className="visually-hidden">
        Sites that use ruido for their interaction sounds, each with a short clip recorded with the sound on. Hover over a clip to hear it, or
        follow its link to try the site.
      </p>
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
