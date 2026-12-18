"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState, type KeyboardEvent, type ReactNode } from "react";
import { play, type Emphasis } from "@anaarsonist/ruido";
import { TextMorph } from "torph/react";
import { useSoundSettings } from "@/components/sound/sound-settings";
import { MiniWave } from "@/components/sound/mini-wave";
import { Tabs } from "@/components/ui/tabs";
import styles from "./try-it.module.css";

const PRESS = { type: "spring", stiffness: 500, damping: 30 } as const;
const PERIODS = ["Day", "Week", "Month"] as const;
const PERIOD_TABS = PERIODS.map((period) => ({ value: period, label: period }));
const SNAP = { type: "spring", duration: 0.3, bounce: 0 } as const;
const EDITS = new Set(["Backspace", "Delete", "Enter"]);
const SAVE_LABELS = {
  idle: "Save",
  saving: "Saving",
  saved: "Saved!",
} as const;
const SAVING_MS = 1400;
const SAVED_MS = 1500;

type SaveState = keyof typeof SAVE_LABELS;

function SaveButton({
  emphasis,
  onSound,
}: {
  emphasis: Emphasis;
  onSound: () => void;
}) {
  const [state, setState] = useState<SaveState>("idle");

  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(
      () => {
        if (state === "saving") {
          play("success", { emphasis: "strong" });
          onSound();
          setState("saved");
        } else {
          setState("idle");
        }
      },
      state === "saving" ? SAVING_MS : SAVED_MS,
    );
    return () => clearTimeout(timer);
  }, [state, onSound]);

  return (
    <motion.button
      type="button"
      className={styles.save}
      data-state={state}
      disabled={state !== "idle"}
      aria-live="polite"
      animate={{ paddingRight: state === "saving" ? 18 : 20 }}
      whileTap={{ scale: 0.95 }}
      transition={PRESS}
      onClick={() => {
        play("tap", { emphasis });
        onSound();
        setState("saving");
      }}
    >
      <TextMorph>{SAVE_LABELS[state]}</TextMorph>
      <AnimatePresence initial={false}>
        {state === "saving" ? (
          <motion.span
            key="spinner"
            className={styles.spinner}
            initial={{ width: 0, marginLeft: 0, opacity: 0, scale: 0.5 }}
            animate={{ width: 14, marginLeft: 8, opacity: 1, scale: 1 }}
            exit={{ width: 0, marginLeft: 0, opacity: 0, scale: 0.5 }}
            transition={PRESS}
          >
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
              <circle
                cx="7"
                cy="7"
                r="5.5"
                fill="none"
                stroke="currentColor"
                strokeOpacity="0.2"
                strokeWidth="2"
              />
              <path
                d="M7 1.5a5.5 5.5 0 0 1 5.5 5.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </motion.span>
        ) : null}
      </AnimatePresence>
    </motion.button>
  );
}

interface DemoProps {
  label: string;
  hint: string;
  playing: number;
  children: ReactNode;
}

function Demo({ label, hint, playing, children }: DemoProps) {
  return (
    <div className={styles.card}>
      <div className={styles.head}>
        <MiniWave playing={playing} />
        <span>{label}</span>
      </div>
      <div className={styles.stage}>{children}</div>
      <p className={styles.hint}>{hint}</p>
    </div>
  );
}

function usePulse(): [number, () => void] {
  const [count, setCount] = useState(0);
  const [pulse] = useState(() => () => setCount((value) => value + 1));
  return [count, pulse];
}

export function TryIt() {
  const { emphasis } = useSoundSettings();
  const [tapped, tap] = usePulse();
  const [typed, type] = usePulse();
  const [picked, pick] = usePulse();
  const [flipped, flip] = usePulse();
  const [period, setPeriod] = useState<(typeof PERIODS)[number]>("Week");
  const [on, setOn] = useState(false);

  const onKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key.length === 1 || EDITS.has(event.key)) type();
  };

  return (
    <div className={styles.grid} data-ruido-emphasis={emphasis}>
      <Demo label="Tap" hint="Press Save" playing={tapped}>
        <SaveButton emphasis={emphasis} onSound={tap} />
      </Demo>

      <Demo label="Type" hint="Type anything, Enter is louder" playing={typed}>
        <textarea
          className={styles.input}
          data-ruido
          rows={4}
          placeholder="Start typing…"
          aria-label="Type something"
          onKeyDown={onKey}
        />
      </Demo>

      <Demo label="Select" hint="Pick a different period" playing={picked}>
        <Tabs
          label="Period"
          items={PERIOD_TABS}
          value={period}
          size="large"
          quiet={false}
          onChange={(value) => {
            setPeriod(value);
            pick();
          }}
        />
      </Demo>

      <Demo label="Toggle" hint="Flip the switch on and off" playing={flipped}>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label="Email me updates"
          className={styles.switch}
          data-ruido="toggle"
          data-ruido-pitch={on ? "-3" : undefined}
          onClick={() => {
            setOn(!on);
            flip();
          }}
        >
          <motion.span
            className={styles.fill}
            initial={false}
            animate={{ opacity: on ? 1 : 0 }}
            transition={SNAP}
          />
          <motion.span
            className={styles.knob}
            initial={false}
            animate={{ x: on ? 22 : 0 }}
            transition={SNAP}
          />
        </button>
      </Demo>
    </div>
  );
}
