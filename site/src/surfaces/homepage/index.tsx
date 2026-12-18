"use client";

import Link from "next/link";
import { CueGrid } from "./cue-grid";
import { FrameworkTabs } from "@/components/code/framework-tabs";
import { Install } from "@/components/code/install";
import { Squiggle } from "@/components/ui/squiggle";
import { SoundControls } from "@/components/sound/sound-controls";
import { TryIt } from "./try-it";
import { USAGE } from "@/content/frameworks";
import styles from "./styles.module.css";

export function Homepage() {
  return (
    <>
      <section className={styles.section}>
        <h2>Try it</h2>
        <TryIt />
      </section>

      <section className={styles.section} data-gap="install">
        <h2>Install</h2>
        <Install />
      </section>

      <section className={styles.section}>
        <h2>Usage</h2>
        <p className={styles.prose}>
          A cue is one sound for one job: a tap for a button, a keystroke in a
          field, a chord when something works. Each is built from layers of
          tones, FM, noise and struck materials, and every theme ships the
          same eleven, so switching material changes how they sound, not your
          code.
        </p>
        <p className={styles.prose}>
          Emphasis rearranges the layers rather than just turning them up. How
          to build your own is in the{" "}
          <Link
            href="/docs/making-cues"
            data-ruido="tap"
            data-ruido-emphasis="subtle"
          >
            <Squiggle>cue docs</Squiggle>
          </Link>
          .
        </p>
        <div className={styles.usage}>
          <FrameworkTabs tabs={USAGE} />
        </div>
      </section>

      <section className={styles.section}>
        <h2>Cues</h2>
        <SoundControls />
        <CueGrid />
      </section>
    </>
  );
}
