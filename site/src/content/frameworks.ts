import type { Tab } from "@/components/code/framework-tabs";

export const ICONS = {
  React: { src: "/icons/react.svg", width: 14, height: 12.5975 },
  Typescript: { src: "/icons/typescript.svg", width: 14, height: 14 },
  Vue: { src: "/icons/vue.svg", width: 14, height: 12.0859 },
  Svelte: { src: "/icons/svelte.svg", width: 11.6364, height: 14 },
};

export const USAGE: Tab[] = [
  {
    label: "React",
    icon: ICONS.React,
    code: `import { useBind, useSound, sound } from "@anaarsonist/ruido/react";

export function Publish() {
  useBind();
  const done = useSound("success", { emphasis: "strong" });

  return (
    <button {...sound("tap")} onClick={() => publish().then(() => done())}>
      Publish
    </button>
  );
}`,
  },
  {
    label: "Typescript",
    icon: ICONS.Typescript,
    code: `import { bind, play } from "@anaarsonist/ruido";

bind();

async function publish(): Promise<void> {
  await save();
  play("success", { emphasis: "strong" });
}`,
  },
  {
    label: "Vue",
    icon: ICONS.Vue,
    code: `<script setup lang="ts">
import { vSound, useSound } from "@anaarsonist/ruido/vue";

const done = useSound("success", { emphasis: "strong" });
</script>

<template>
  <button v-sound="'tap'" @click="publish().then(() => done())">
    Publish
  </button>
</template>`,
  },
  {
    label: "Svelte",
    icon: ICONS.Svelte,
    code: `<script lang="ts">
  import { sound, play } from "@anaarsonist/ruido/svelte";
  import { fromAction } from "svelte/attachments";

  async function publish() {
    return new Promise<void>((resolve) => setTimeout(resolve, 600));
  }
</script>

<button
  {@attach fromAction(sound, () => "tap")}
  onclick={() => publish().then(() => play("success"))}
>
  Publish
</button>`,
  },
];
