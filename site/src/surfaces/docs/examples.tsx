"use client";

import { useEffect, useRef, useState } from "react";
import { TextMorph } from "torph/react";
import { defineCue, play } from "@anaarsonist/ruido";
import { noise, tone } from "@anaarsonist/ruido/layers";
import { useSound } from "@anaarsonist/ruido/react";
import { useSoundSettings } from "@/components/sound/sound-settings";
import styles from "./styles.module.css";

export function SaveDemo() {
  const { theme, emphasis } = useSoundSettings();
  const saved = useSound("success", { theme, emphasis });
  const failed = useSound("error", { theme, emphasis });
  const [message, setMessage] = useState("Unsaved draft");

  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  function simulate(success: boolean) {
    window.clearTimeout(timer.current);
    setMessage("Saving…");
    timer.current = window.setTimeout(() => {
      if (success) saved();
      else failed();
      setMessage(success ? "Draft saved" : "Save failed");
    }, 400);
  }

  return (
    <>
      <button type="button" className={styles.play} data-ruido="tap" data-ruido-emphasis={emphasis} onClick={() => simulate(true)}>
        <span aria-hidden="true">▶</span> Save draft
      </button>
      <button type="button" className={styles.play} data-ruido="tap" data-ruido-emphasis={emphasis} onClick={() => simulate(false)}>
        <span aria-hidden="true">▶</span> Simulate failure
      </button>
      <span className={styles.saveStatus} aria-hidden="true">
        <TextMorph>{message}</TextMorph>
      </span>
      <span className="visually-hidden" role="status">{message}</span>
    </>
  );
}

const body = tone({ frequency: 640, decay: 0.065, peak: 0.08 });
const plain = defineCue({ layers: [body] });
const click = defineCue({
  layers: [body, noise({ type: "bandpass", frequency: 3000, decay: 0.006, peak: 0.12 })],
});

export function LayerDemo() {
  const { theme, emphasis } = useSoundSettings();
  return (
    <>
      <button type="button" className={styles.play} onClick={() => play(plain, { theme, emphasis })}>
        <span aria-hidden="true">▶</span> Tone
      </button>
      <button type="button" className={styles.play} onClick={() => play(click, { theme, emphasis })}>
        <span aria-hidden="true">▶</span> Tone + noise
      </button>
    </>
  );
}
