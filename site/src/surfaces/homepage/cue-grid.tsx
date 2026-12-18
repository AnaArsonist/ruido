"use client";

import { motion } from "motion/react";
import { useRef, useState } from "react";
import { TextMorph } from "torph/react";
import { cues, play, start, type Handle } from "@anaarsonist/ruido";
import { useSoundSettings } from "@/components/sound/sound-settings";
import { formatRendered, Waveform } from "@/components/sound/waveform";
import styles from "./cue-grid.module.css";

type CueId = (typeof cues)[number];

export const JOBS: Record<CueId, string> = {
  tap: "Buttons and links",
  type: "Keystrokes in a field",
  select: "Options, tabs, lists",
  toggle: "Switches and checkboxes",
  open: "Menus, drawers, dialogs",
  close: "Dismissing and closing",
  success: "Confirmed completion",
  warning: "Done, but needs a look",
  error: "Failure or refusal",
  notify: "Something arrived",
  loading: "Hold to play, sustained while busy",
};

const PRESS = { type: "spring", stiffness: 500, damping: 30 } as const;

function Cue({ name }: { name: CueId }) {
  const { theme, emphasis } = useSoundSettings();
  const [meta, setMeta] = useState("");
  const [focused, setFocused] = useState(false);
  const [playing, setPlaying] = useState(0);
  const [held, setHeld] = useState(false);
  const handle = useRef<Handle | null>(null);
  const sustained = name === "loading";

  const release = () => {
    handle.current?.release();
    handle.current = null;
    setHeld(false);
  };

  return (
    <motion.button
      type="button"
      className={styles.cue}
      aria-label={`${name}: ${JOBS[name]}`}
      data-active={held || undefined}
      data-wide={sustained || undefined}
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.97 }}
      transition={PRESS}
      onHoverStart={() => setFocused(true)}
      onHoverEnd={() => setFocused(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onClick={sustained ? undefined : () => {
        play(name, { theme, emphasis });
        setPlaying((count) => count + 1);
      }}
      onPointerDown={sustained ? () => {
        handle.current?.release();
        handle.current = start(name, { theme, emphasis });
        setHeld(true);
      } : undefined}
      onPointerUp={sustained ? release : undefined}
      onPointerLeave={sustained ? release : undefined}
      onPointerCancel={sustained ? release : undefined}
    >
      <span className={styles.title}>{name}</span>
      <Waveform
        cue={name}
        theme={theme}
        emphasis={emphasis}
        height={40}
        pitch={6}
        weight={0.42}
        playing={playing}
        held={held}
        className={styles.wave}
        onRender={(rendered) => setMeta(formatRendered(rendered))}
      />
      <TextMorph className={styles.job}>{focused && meta ? meta : JOBS[name]}</TextMorph>
    </motion.button>
  );
}

export function CueGrid() {
  return (
    <div className={styles.grid}>
      {cues.map((name) => (
        <Cue key={name} name={name} />
      ))}
    </div>
  );
}
