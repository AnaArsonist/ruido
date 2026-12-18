"use client";

import { useState } from "react";
import { CodeBlock } from "./code-block";
import { Tabs, type TabItem } from "@/components/ui/tabs";
import styles from "./framework-tabs.module.css";

export interface Tab {
  label: string;
  code: string;
  icon?: TabItem<string>["icon"];
}

export function FrameworkTabs({ tabs }: { tabs: Tab[] }) {
  const [active, setActive] = useState(tabs[0]?.label ?? "");
  const current = tabs.find((tab) => tab.label === active) ?? tabs[0];
  const items = tabs.map((tab) => ({ value: tab.label, label: tab.label, icon: tab.icon }));

  return (
    <div className={styles.tabs}>
      <Tabs label="Framework" items={items} value={current?.label ?? ""} onChange={setActive} variant="pill" />
      <CodeBlock code={current?.code ?? ""} />
    </div>
  );
}
