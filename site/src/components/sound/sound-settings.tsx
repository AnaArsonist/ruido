"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { bind, registerTheme, setEnabled, setTheme, setVolume, type Emphasis, type Theme } from "@anaarsonist/ruido";
import { glass, plastic, synth, wood } from "@anaarsonist/ruido/themes";

export const THEMES: Theme[] = [plastic, glass, wood, synth];
THEMES.forEach(registerTheme);

export const EMPHASES: Emphasis[] = ["subtle", "normal", "strong"];

interface SoundSettings {
  theme: Theme;
  emphasis: Emphasis;
  volume: number;
  enabled: boolean;
  setTheme: (theme: Theme) => void;
  setEmphasis: (emphasis: Emphasis) => void;
  setVolume: (volume: number) => void;
  setEnabled: (enabled: boolean) => void;
}

const SoundContext = createContext<SoundSettings | null>(null);

export function SoundProvider({ children }: { children: ReactNode }) {
  const [theme, chooseTheme] = useState<Theme>(plastic);
  const [emphasis, setEmphasis] = useState<Emphasis>("normal");
  const [volume, chooseVolume] = useState(0.8);
  const [enabled, chooseEnabled] = useState(true);

  useEffect(() => bind(), []);

  useEffect(() => {
    setTheme(theme);
    document.documentElement.dataset.theme = theme.name;
  }, [theme]);

  useEffect(() => setVolume(volume), [volume]);
  useEffect(() => setEnabled(enabled), [enabled]);

  const value = useMemo(
    () => ({
      theme,
      emphasis,
      volume,
      enabled,
      setTheme: chooseTheme,
      setEmphasis,
      setVolume: chooseVolume,
      setEnabled: chooseEnabled,
    }),
    [theme, emphasis, volume, enabled],
  );

  return <SoundContext.Provider value={value}>{children}</SoundContext.Provider>;
}

export function useSoundSettings(): SoundSettings {
  const settings = useContext(SoundContext);
  if (!settings) throw new Error("useSoundSettings needs a SoundProvider");
  return settings;
}
