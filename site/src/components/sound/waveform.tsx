"use client";

import { motion, useReducedMotion } from "motion/react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { renderToBuffer, type Cue, type CueName, type Emphasis, type PlayOptions, type Theme } from "@anaarsonist/ruido";
import styles from "./waveform.module.css";

export interface Rendered {
  buffer: AudioBuffer;
  peakDb: number;
}

interface WaveformProps {
  cue: CueName | Cue;
  theme: Theme;
  emphasis: Emphasis;
  options?: PlayOptions;
  width?: number;
  height?: number;
  bars?: number;
  pitch?: number;
  weight?: number;
  playing?: number;
  held?: boolean;
  className?: string;
  onRender?: (rendered: Rendered) => void;
  onError?: (error: unknown) => void;
}

const FLOOR_DB = 30;
const TAIL_DB = 26;
const CONTRAST = 1.7;
const DOT = 0.1;

function audibleEnd(left: Float32Array, right: Float32Array): number {
  let top = 0;
  for (let i = 0; i < left.length; i++) top = Math.max(top, Math.abs(((left[i] ?? 0) + (right[i] ?? 0)) / 2));
  const threshold = top * 10 ** (-TAIL_DB / 20);
  for (let i = left.length - 1; i >= 0; i--) {
    if (Math.abs(((left[i] ?? 0) + (right[i] ?? 0)) / 2) > threshold) return Math.min(left.length, Math.ceil(i * 1.12) + 1);
  }
  return left.length;
}

interface Shape {
  levels: number[];
  span: number;
}

function shape(buffer: AudioBuffer, count: number): Shape {
  const left = buffer.getChannelData(0);
  const right = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : left;
  const length = audibleEnd(left, right);
  return { levels: levels(left, right, length, count), span: length / buffer.sampleRate };
}

function levels(left: Float32Array, right: Float32Array, length: number, count: number): number[] {
  const size = length / count;
  const peaks = Array.from({ length: count }, (_, bar) => {
    let loudest = 0;
    const end = Math.min(length, Math.round((bar + 1) * size));
    for (let i = Math.round(bar * size); i < end; i++) {
      loudest = Math.max(loudest, Math.abs(((left[i] ?? 0) + (right[i] ?? 0)) / 2));
    }
    return loudest;
  });
  const top = Math.max(...peaks);
  if (top <= 0) return peaks.map(() => 0);
  return peaks.map((value) => {
    if (value <= 0) return 0;
    const db = 20 * Math.log10(value / top);
    return Math.max(0, Math.min(1, 1 + db / FLOOR_DB)) ** CONTRAST;
  });
}

function peak(buffer: AudioBuffer): number {
  let loudest = 0;
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    for (const value of buffer.getChannelData(channel)) loudest = Math.max(loudest, Math.abs(value));
  }
  return loudest > 0 ? 20 * Math.log10(loudest) : -Infinity;
}

const GROW = { type: "spring", stiffness: 260, damping: 26 } as const;

export function Waveform({
  cue,
  theme,
  emphasis,
  options,
  width = 320,
  height = 72,
  bars = 18,
  pitch,
  weight = 0.36,
  playing = 0,
  held = false,
  className,
  onRender,
  onError,
}: WaveformProps) {
  const callbacks = useRef({ onRender, onError, options });
  const svg = useRef<SVGSVGElement>(null);
  const [buffer, setBuffer] = useState<AudioBuffer | null>(null);
  const [measured, setMeasured] = useState(0);
  const reduced = useReducedMotion();
  const fluid = pitch !== undefined;

  const span = fluid ? measured : width;
  const count = fluid ? Math.max(4, Math.floor(span / pitch)) : bars;
  const step = fluid ? span / Math.max(1, count - 1 + weight) : span / count;
  const stroke = Math.min(step * weight, height * 0.09);
  const inset = fluid ? stroke / 2 : step / 2;
  const middle = height / 2;
  const reach = middle * 0.8 - stroke / 2;
  const drawn = useMemo(() => (buffer && span > 0 ? shape(buffer, count) : null), [buffer, count, span]);

  useEffect(() => {
    callbacks.current = { onRender, onError, options };
  });

  useLayoutEffect(() => {
    const element = svg.current;
    if (!fluid || !element) return;
    const observer = new ResizeObserver(([entry]) => setMeasured(Math.round(entry?.contentRect.width ?? 0)));
    observer.observe(element);
    return () => observer.disconnect();
  }, [fluid]);

  useEffect(() => {
    let cancelled = false;
    renderToBuffer(cue, { ...callbacks.current.options, theme, emphasis, sampleRate: 22050 })
      .then((rendered) => {
        if (cancelled) return;
        setBuffer(rendered);
        callbacks.current.onRender?.({ buffer: rendered, peakDb: peak(rendered) });
      })
      .catch((error: unknown) => {
        if (!cancelled) callbacks.current.onError?.(error);
      });
    return () => {
      cancelled = true;
    };
  }, [cue, theme, emphasis]);

  return (
    <svg
      ref={svg}
      viewBox={`0 0 ${Math.max(1, span)} ${height}`}
      width={fluid ? undefined : width}
      height={height}
      className={[styles.wave, fluid ? styles.fluid : undefined, className].filter(Boolean).join(" ")}
      style={{ aspectRatio: fluid ? undefined : `${width} / ${height}`, "--n": count, "--span": `${drawn?.span ?? 0.4}s` } as CSSProperties}
      data-sweep={held ? "held" : playing > 0 ? (playing % 2 ? "a" : "b") : undefined}
      aria-hidden="true"
    >
      {drawn?.levels.map((level, index) => {
        const x = inset + index * step;
        const half = level < DOT ? 0 : Math.max(stroke, level * reach);
        return (
          <motion.line
            key={index}
            x1={x}
            x2={x}
            initial={{ y1: middle, y2: middle }}
            animate={{ y1: middle - half, y2: middle + half }}
            transition={reduced ? { duration: 0 } : { ...GROW, delay: index * 0.006 }}
            strokeWidth={stroke}
            className={styles.bar}
            style={{ "--i": index } as CSSProperties}
          />
        );
      })}
    </svg>
  );
}

export function formatRendered({ buffer, peakDb }: Rendered): string {
  return `${Math.round(buffer.duration * 1000)} ms · ${Number.isFinite(peakDb) ? peakDb.toFixed(1) : "−∞"} dB`;
}
