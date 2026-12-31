"use client";

import { useState } from "react";
import { EMPHASES, useSoundSettings } from "@/components/sound/sound-settings";
import { Tabs } from "@/components/ui/tabs";
import { SOUNDPACKS } from "@/content/soundpacks/index";
import { Pack } from "./pack";
import styles from "./styles.module.css";

const EMPHASIS_TABS = EMPHASES.map((emphasis) => ({ value: emphasis, label: emphasis }));

export function Soundpacks({ sources }: { sources: Record<string, string> }) {
  const { emphasis, setEmphasis } = useSoundSettings();
  const [open, setOpen] = useState<string | null>(null);

  return (
    <section className={styles.page} aria-label="Soundpacks">
      <h1 className="visually-hidden">UI soundpacks</h1>
      <Tabs label="Emphasis" items={EMPHASIS_TABS} value={emphasis} onChange={setEmphasis} />
      <ul className={styles.packs}>
        {SOUNDPACKS.map((pack, index) => {
          const { name } = pack.theme;
          return (
            <Pack
              key={name}
              pack={pack}
              source={sources[name] ?? ""}
              emphasis={emphasis}
              divided={index > 0}
              open={open === name}
              onToggle={() => setOpen((current) => (current === name ? null : name))}
            />
          );
        })}
      </ul>
    </section>
  );
}
