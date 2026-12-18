"use client";

import { motion } from "motion/react";
import { useRef, useState } from "react";
import { VolumeIcon } from "@/components/sound/volume-icon";
import styles from "./pronounce.module.css";

const SPOKEN = "Rue E dough";
const SPELLED = "roo-ee-doh";
const PRESS = { type: "spring", stiffness: 500, damping: 30 } as const;

const NOVELTY = new Set([
  "Albert",
  "Bad News",
  "Bahh",
  "Bells",
  "Boing",
  "Bubbles",
  "Cellos",
  "Good News",
  "Jester",
  "Organ",
  "Superstar",
  "Trinoids",
  "Whisper",
  "Wobble",
  "Zarvox",
]);

function englishVoices(): SpeechSynthesisVoice[] {
  return window.speechSynthesis
    .getVoices()
    .filter((voice) => voice.lang.toLowerCase().startsWith("en") && !NOVELTY.has(voice.name));
}

function shuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

export function Pronounce({ word }: { word: string }) {
  const [speaking, setSpeaking] = useState(false);
  const current = useRef<SpeechSynthesisUtterance | null>(null);
  const queue = useRef<SpeechSynthesisVoice[]>([]);
  const last = useRef<string | null>(null);

  const nextVoice = (): SpeechSynthesisVoice | undefined => {
    if (queue.current.length === 0) {
      const voices = englishVoices();
      if (voices.length === 0) return undefined;
      queue.current = shuffle(voices);
      if (queue.current.length > 1 && queue.current[0]?.name === last.current) queue.current.push(queue.current.shift()!);
    }
    const voice = queue.current.shift();
    last.current = voice?.name ?? null;
    return voice;
  };

  const say = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(SPOKEN);
    utterance.lang = "en-US";
    utterance.rate = 1.15;
    const voice = nextVoice();
    if (voice) utterance.voice = voice;
    const done = () => {
      if (current.current === utterance) setSpeaking(false);
    };
    utterance.onend = done;
    utterance.onerror = done;
    current.current = utterance;
    setSpeaking(true);
    synth.speak(utterance);
  };

  return (
    <motion.button
      type="button"
      className={styles.button}
      aria-label={`Hear how to say ${word}`}
      title={`Say it: ${SPELLED}`}
      data-speaking={speaking || undefined}
      whileTap={{ scale: 0.88 }}
      transition={PRESS}
      onClick={say}
    >
      <VolumeIcon level={speaking ? "full" : "minimum"} className={styles.icon} />
    </motion.button>
  );
}
