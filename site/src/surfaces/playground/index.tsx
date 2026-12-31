"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import styles from "./styles.module.css";

function PlaygroundGuide() {
  return (
    <div className={styles.fallback}>
      <h2>Make a UI sound with ruido</h2>
      <p>
        The playground lets you build a soundpack in your browser. The interactive editor needs JavaScript to play sounds
        with Web Audio. You can also follow the <Link data-ruido="tap" data-ruido-emphasis="subtle" href="/docs/making-cues">guide to making cues</Link> in TypeScript.
      </p>
      <h2>Try a two-note success cue</h2>
      <p>
        Choose the success cue and start with a short tone. Add a second tone a little later on the timeline and raise
        its pitch. Play the pair, then move the second note closer to the first until the two notes sound like one gesture.
      </p>
      <p>
        Adjust the attack to soften the start of each note and shorten the release for a crisper ending. Read about{" "}
        <Link data-ruido="tap" data-ruido-emphasis="subtle" href="/docs/layers">layers</Link> to shape the sound or add a little room reverb from the{" "}
        <Link data-ruido="tap" data-ruido-emphasis="subtle" href="/docs/effects">effects</Link> library. Copy the finished <Link data-ruido="tap" data-ruido-emphasis="subtle" href="/docs/themes">theme</Link> into
        your app and select it with <code>setTheme()</code>.
      </p>
    </div>
  );
}

const Studio = dynamic(() => import("./studio").then((module) => module.Studio), {
  ssr: false,
  loading: PlaygroundGuide,
});

export function Playground() {
  return (
    <section aria-label="Playground">
      <h1 className="visually-hidden">UI sound playground</h1>
      <Studio />
    </section>
  );
}
