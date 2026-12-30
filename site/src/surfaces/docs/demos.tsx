"use client";

import { useRef, useState } from "react";
import { attrs, cues, play, start, type CueName, type Emphasis, type Handle, type PlayOptions } from "@anaarsonist/ruido";
import { JOBS } from "@/content/cues";
import { THEMES, useSoundSettings } from "@/components/sound/sound-settings";
import styles from "./styles.module.css";

export function Play({ cue, label, ...options }: { cue: CueName; label?: string } & PlayOptions) {
  const { theme, emphasis } = useSoundSettings();
  return (
    <button type="button" className={styles.play} onClick={() => play(cue, { theme, emphasis, ...options })}>
      <span aria-hidden="true">▶</span> {label ?? cue}
    </button>
  );
}

export function Hold({ cue = "loading", label }: { cue?: CueName; label?: string }) {
  const { theme, emphasis } = useSoundSettings();
  const handle = useRef<Handle | null>(null);
  const [active, setActive] = useState(false);
  const release = () => {
    handle.current?.release();
    handle.current = null;
    setActive(false);
  };
  return (
    <button
      type="button"
      className={styles.play}
      data-active={active || undefined}
      onPointerDown={() => {
        handle.current?.release();
        handle.current = start(cue, { theme, emphasis });
        setActive(true);
      }}
      onPointerUp={release}
      onPointerLeave={release}
      onPointerCancel={release}
    >
      <span aria-hidden="true">◉</span> {label ?? `Hold ${cue}`}
    </button>
  );
}

export function PressPair() {
  const { emphasis } = useSoundSettings();
  return (
    <>
      <button type="button" className={styles.play} {...attrs({ cue: "tap", emphasis })}>
        <span aria-hidden="true">▶</span> One sound
      </button>
      <button type="button" className={styles.play} {...attrs({ cue: "tap", release: true, emphasis })}>
        <span aria-hidden="true">▶</span> Down and up
      </button>
    </>
  );
}

export function ThemeComparison({ emphasis }: { emphasis?: Emphasis }) {
  return THEMES.map((theme) => (
    <Play key={theme.name} cue="success" theme={theme} label={theme.name} {...(emphasis && { emphasis })} />
  ));
}

export function EmphasisRow({ cue }: { cue: CueName }) {
  const levels: Emphasis[] = ["subtle", "normal", "strong"];
  return (
    <div className={styles.demoRow}>
      {levels.map((level) => (
        <Play key={level} cue={cue} emphasis={level} label={`${cue} · ${level}`} />
      ))}
    </div>
  );
}

export function CueTable() {
  return (
    <table>
      <thead>
        <tr>
          <th>Cue</th>
          <th>Job</th>
          <th>Listen</th>
        </tr>
      </thead>
      <tbody>
        {cues.map((name) => (
          <tr key={name}>
            <td>
              <code>{name}</code>
            </td>
            <td>{JOBS[name]}</td>
            <td>{name === "loading" ? <Hold /> : <Play cue={name} label="Play" />}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function DemoRow({ children }: { children: React.ReactNode }) {
  return <div className={styles.demoRow}>{children}</div>;
}
