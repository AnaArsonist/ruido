"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { TextMorph } from "torph/react";
import { cues, play, start, type Emphasis, type Handle, type Theme } from "@anaarsonist/ruido";
import { Waveform } from "@/components/sound/waveform";
import type { Soundpack } from "@/content/soundpacks/index";
import { MenuItem, Popover } from "@/surfaces/playground/popover";
import { Divider } from "./divider";
import { agentPrompt } from "./prompt";
import styles from "./styles.module.css";

type CueId = (typeof cues)[number];

const PRESS = { type: "spring", stiffness: 500, damping: 30 } as const;
const FACE = { rest: { scale: 1 }, press: { scale: 0.97 } } as const;
const POP = { type: "spring", stiffness: 520, damping: 24 } as const;
const UNFOLD = { type: "spring", stiffness: 300, damping: 32 } as const;
const HOLD_KEYS = new Set([" ", "Enter"]);

function Chip({ name, theme, emphasis }: { name: CueId; theme: Theme; emphasis: Emphasis }) {
  const [playing, setPlaying] = useState(0);
  const [held, setHeld] = useState(false);
  const handle = useRef<Handle | null>(null);
  const sustained = name === "loading";

  useEffect(
    () => () => {
      handle.current?.release();
      handle.current = null;
    },
    [],
  );

  const hold = () => {
    handle.current?.release();
    handle.current = start(name, { theme, emphasis });
    setHeld(true);
  };

  const release = () => {
    handle.current?.release();
    handle.current = null;
    setHeld(false);
  };

  const holdKey = (event: KeyboardEvent) => {
    if (!HOLD_KEYS.has(event.key) || event.repeat) return;
    event.preventDefault();
    hold();
  };

  const releaseKey = (event: KeyboardEvent) => {
    if (HOLD_KEYS.has(event.key)) release();
  };

  return (
    <motion.button
      type="button"
      className={styles.chip}
      aria-label={sustained ? `${name}, hold to play` : name}
      data-active={held || undefined}
      data-wide={sustained || undefined}
      initial="rest"
      animate="rest"
      whileTap="press"
      onClick={
        sustained
          ? undefined
          : () => {
              play(name, { theme, emphasis });
              setPlaying((count) => count + 1);
            }
      }
      onPointerDown={sustained ? hold : undefined}
      onPointerUp={sustained ? release : undefined}
      onPointerLeave={sustained ? release : undefined}
      onPointerCancel={sustained ? release : undefined}
      onKeyDown={sustained ? holdKey : undefined}
      onKeyUp={sustained ? releaseKey : undefined}
      onBlur={sustained ? release : undefined}
    >
      <motion.span className={styles.chipFace} variants={FACE} transition={PRESS}>
        <span className={styles.chipName}>{name}</span>
        <Waveform cue={name} theme={theme} emphasis={emphasis} height={28} pitch={5} weight={0.42} playing={playing} held={held} className={styles.chipWave} />
      </motion.span>
    </motion.button>
  );
}

function CopyMenu({ name, source }: { name: string; source: string }) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const close = (refocus: boolean) => {
    setOpen(false);
    if (refocus) trigger.current?.focus();
  };

  const copy = async (text: string) => {
    close(true);
    try {
      await navigator.clipboard.writeText(text);
      play("success", { emphasis: "subtle" });
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {}
  };

  return (
    <div className={styles.menuSlot}>
      <button
        ref={trigger}
        type="button"
        className={styles.copy}
        aria-label={`Copy ${name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          if (!open) play("open", { emphasis: "subtle" });
          setOpen(!open);
        }}
      >
        <TextMorph>{copied ? "Copied" : "Copy"}</TextMorph>
      </button>
      <AnimatePresence>
        {open ? (
          <Popover label={`Copy ${name}`} anchor={trigger} align="end" className={styles.menu} plain onClose={close}>
            <MenuItem onSelect={() => copy(source)}>Copy file</MenuItem>
            <MenuItem onSelect={() => copy(agentPrompt(name, source))}>Copy for agent</MenuItem>
          </Popover>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

interface PackProps {
  pack: Soundpack;
  source: string;
  emphasis: Emphasis;
  divided: boolean;
  open: boolean;
  onToggle: () => void;
}

export function Pack({ pack, source, emphasis, divided, open, onToggle }: PackProps) {
  const id = useId();
  const reduced = useReducedMotion();
  const name = pack.theme.name;

  const toggle = () => {
    play(open ? "close" : "open", { theme: pack.theme, emphasis: "subtle" });
    onToggle();
  };

  return (
    <li className={styles.pack} style={{ "--accent": pack.accent, "--wave": pack.accent } as CSSProperties}>
      {divided ? <Divider /> : null}
      <div className={styles.row}>
        <h2 className={styles.heading}>
          <button type="button" className={styles.header} aria-expanded={open} aria-controls={`${id}-cues`} onClick={toggle}>
            <span className={styles.dot} aria-hidden="true" />
            <span className={styles.name}>{name}</span>
            <svg className={styles.chevron} width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
              <motion.path
                initial={false}
                animate={{ d: open ? "M3 7.5L6 4.5L9 7.5" : "M3 4.5L6 7.5L9 4.5" }}
                transition={reduced ? { duration: 0 } : POP}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </h2>
        <CopyMenu name={name} source={source} />
      </div>
      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            id={`${id}-cues`}
            role="group"
            aria-label={`${name} cues`}
            className={styles.panel}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={reduced ? { duration: 0 } : UNFOLD}
          >
            <div className={styles.cues}>
              {cues.map((cue) => (
                <Chip key={cue} name={cue} theme={pack.theme} emphasis={emphasis} />
              ))}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </li>
  );
}
