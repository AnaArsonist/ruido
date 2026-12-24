"use client";

import { Dropdown } from "@/components/ui/dropdown";
import { EMPHASES, THEMES, useSoundSettings } from "./sound-settings";
import { Tabs } from "@/components/ui/tabs";
import styles from "./sound-controls.module.css";

const MATERIALS = THEMES.map((theme) => theme.name);
const EMPHASIS_TABS = EMPHASES.map((emphasis) => ({ value: emphasis, label: emphasis }));

export function SoundControls({ className }: { className?: string }) {
  const { theme, setTheme, emphasis, setEmphasis } = useSoundSettings();

  return (
    <div className={[styles.controls, className].filter(Boolean).join(" ")}>
      <Dropdown
        label="Material"
        items={MATERIALS}
        value={theme.name}
        emphasis={emphasis}
        onChange={(name) => setTheme(THEMES.find((item) => item.name === name) ?? theme)}
      />
      <Tabs label="Emphasis" items={EMPHASIS_TABS} value={emphasis} onChange={setEmphasis} />
    </div>
  );
}
