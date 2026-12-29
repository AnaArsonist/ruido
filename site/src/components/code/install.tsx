"use client";

import { useState } from "react";
import { CodeBlock } from "./code-block";
import { Tabs, type TabItem } from "@/components/ui/tabs";
import styles from "./install.module.css";

type Manager = "bun" | "pnpm" | "yarn" | "npm";

const MANAGERS: TabItem<Manager>[] = [
  { value: "bun", label: "bun" },
  { value: "pnpm", label: "pnpm" },
  { value: "yarn", label: "yarn" },
  { value: "npm", label: "npm" },
];

const COMMANDS: Record<Manager, string> = {
  bun: "bun add @anaarsonist/ruido",
  pnpm: "pnpm add @anaarsonist/ruido",
  yarn: "yarn add @anaarsonist/ruido",
  npm: "npm install @anaarsonist/ruido",
};

export function Install() {
  const [manager, setManager] = useState<Manager>("bun");

  return (
    <div className={styles.install}>
      <Tabs label="Package manager" items={MANAGERS} value={manager} onChange={setManager} />
      <CodeBlock code={COMMANDS[manager]} prompt="$" hideScrollbar />
    </div>
  );
}
