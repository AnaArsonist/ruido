import { useCallback, useEffect, useRef, useState } from "react";

const LIMIT = 100;

export function useDebounced<T>(value: T, delay: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
}
const COALESCE_MS = 700;

interface Stack<T> {
  past: T[];
  present: T;
  future: T[];
}

export interface History<T> {
  value: T;
  commit: (update: (current: T) => T, group?: string) => void;
  begin: () => void;
  live: (update: (current: T) => T) => void;
  end: () => void;
  undo: () => void;
  redo: () => void;
  reset: (value: T) => void;
  canUndo: boolean;
  canRedo: boolean;
}

export function useHistory<T>(initial: () => T): History<T> {
  const [stack, setStack] = useState<Stack<T>>(() => ({ past: [], present: initial(), future: [] }));
  const last = useRef<{ group: string; at: number } | null>(null);
  const gesturing = useRef(false);

  const commit = useCallback((update: (current: T) => T, group?: string) => {
    const now = performance.now();
    const previous = last.current;
    const merge = group !== undefined && previous?.group === group && now - previous.at < COALESCE_MS;
    const mark = group === undefined ? null : { group, at: now };
    last.current = mark;
    setStack((current) => {
      const next = update(current.present);
      if (Object.is(next, current.present)) {
        if (mark && last.current === mark) last.current = previous;
        return current;
      }
      if (merge) return { ...current, present: next, future: [] };
      return { past: [...current.past, current.present].slice(-LIMIT), present: next, future: [] };
    });
  }, []);

  const begin = useCallback(() => {
    last.current = null;
    gesturing.current = true;
    setStack((current) => ({ past: [...current.past, current.present].slice(-LIMIT), present: current.present, future: [] }));
  }, []);

  const live = useCallback((update: (current: T) => T) => {
    setStack((current) => {
      const next = update(current.present);
      return Object.is(next, current.present) ? current : { ...current, present: next };
    });
  }, []);

  const end = useCallback(() => {
    if (!gesturing.current) return;
    gesturing.current = false;
    setStack((current) => {
      const before = current.past.at(-1);
      if (before === undefined || JSON.stringify(before) !== JSON.stringify(current.present)) return current;
      return { ...current, past: current.past.slice(0, -1), present: before };
    });
  }, []);

  const undo = useCallback(() => {
    if (gesturing.current) return;
    last.current = null;
    setStack((current) => {
      const previous = current.past.at(-1);
      if (previous === undefined) return current;
      return { past: current.past.slice(0, -1), present: previous, future: [current.present, ...current.future] };
    });
  }, []);

  const redo = useCallback(() => {
    if (gesturing.current) return;
    last.current = null;
    setStack((current) => {
      const [next, ...rest] = current.future;
      if (next === undefined) return current;
      return { past: [...current.past, current.present], present: next, future: rest };
    });
  }, []);

  const reset = useCallback((value: T) => {
    gesturing.current = false;
    last.current = null;
    setStack((current) => ({ past: [...current.past, current.present].slice(-LIMIT), present: value, future: [] }));
  }, []);

  return {
    value: stack.present,
    commit,
    begin,
    live,
    end,
    undo,
    redo,
    reset,
    canUndo: stack.past.length > 0,
    canRedo: stack.future.length > 0,
  };
}
