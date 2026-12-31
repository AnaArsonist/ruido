"use client";

import Link from "next/link";
import { CueGrid } from "./cue-grid";
import { CodeBlock } from "@/components/code/code-block";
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
        <p className={styles.prose}>
          Your site already has its own typeface and palette. ruido is a UI
          sound library that gives it a sound to match. Use the built-in cues or
          write your own. Web Audio synthesises each sound in the browser.
        </p>
      </section>

      <section className={styles.section}>
        <h2>Try UI sound effects</h2>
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
          field, a chord when something works. Your code names the cue and the
          theme decides how it sounds. Every theme ships the same eleven, so
          changing your site&apos;s sound never means touching the code that
          plays it.
        </p>
        <p className={styles.prose}>
          Each cue is a stack of layers: tones, FM, noise and struck materials.
          Emphasis rearranges them rather than just turning them up. How to
          write your own is in the{" "}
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

      <section className={styles.section}>
        <h2>Make your own</h2>
        <p className={styles.prose}>
          The eleven cues above are a starting point. A cue is a few lines of
          code: layers with envelopes, a little random variation, an effect or
          two. Change a frequency or a decay and the sound becomes your
          site&apos;s, not ruido&apos;s.
        </p>
        <p className={styles.prose}>
          Build one in the{" "}
          <Link
            href="/playground"
            data-ruido="open"
            data-ruido-emphasis="subtle"
          >
            <Squiggle>playground</Squiggle>
          </Link>
          : drag layers onto a timeline, hear every change, then copy it into
          your code. Put your cues in a theme that extends a built-in, and any
          cue you leave out still plays.{" "}
          <Link
            href="/docs/making-cues"
            data-ruido="tap"
            data-ruido-emphasis="subtle"
          >
            <Squiggle>Making cues</Squiggle>
          </Link>{" "}
          and{" "}
          <Link
            href="/docs/themes"
            data-ruido="tap"
            data-ruido-emphasis="subtle"
          >
            <Squiggle>themes</Squiggle>
          </Link>{" "}
          cover the API, the same one the built-ins use.
        </p>
      </section>

      <section className={styles.section}>
        <h2>Agent skill</h2>
        <p className={styles.prose}>
          ruido has a skill for coding agents. It teaches yours which cue fits
          which moment, how to turn a description into a sound, and which
          mistakes play nothing without an error. What it covers is in the{" "}
          <Link
            href="/docs/skill"
            data-ruido="tap"
            data-ruido-emphasis="subtle"
          >
            <Squiggle>skill docs</Squiggle>
          </Link>
          .
        </p>
        <CodeBlock code="npx skills add AnaArsonist/ruido" prompt="$" />
      </section>
    </>
  );
}
