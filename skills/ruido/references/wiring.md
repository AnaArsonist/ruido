# Wiring ruido into an app

Contents:

- [Plain HTML and TypeScript](#plain-html-and-typescript)
- [React](#react)
- [Next.js](#nextjs)
- [React Native and Expo](#react-native-and-expo)
- [Vue and Nuxt](#vue-and-nuxt)
- [Svelte and SvelteKit](#svelte-and-sveltekit)
- [Press and release](#press-and-release)
- [Component libraries, portals and state callbacks](#component-libraries-portals-and-state-callbacks)
- [Sound settings](#sound-settings)
- [Themes in an app](#themes-in-an-app)
- [Reference: attributes, triggers, options, functions](#reference)
- [My sound isn't playing](#my-sound-isnt-playing)

## Plain HTML and TypeScript

Works for static sites, Astro, htmx, web components and any server-rendered markup. Call `bind()` once in the script that runs on every page.

```html
<button data-ruido>Save</button>
<input data-ruido placeholder="Search" />
<input type="checkbox" data-ruido="toggle" />
<button data-ruido="open" data-ruido-emphasis="subtle">Details</button>
```

```ts
import { bind, play } from "@anaarsonist/ruido";

bind();

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    await send(new FormData(form));
    play("success");
  } catch {
    play("error");
  }
});
```

`bind()` returns a function that removes the listeners, and `bind(element)` covers only that subtree. Binding the same root twice is safe. Inside a shadow root, bind the shadow root itself (`bind(shadowRoot)`), because the document only sees the host element.

`attach(element, param)` sets the attributes on one element from code and binds the document for you. It returns `update(param)` and `destroy()`.

## React

```tsx
import { useBind, useHold, useSound, useTheme, sound } from "@anaarsonist/ruido/react";
import { wood } from "@anaarsonist/ruido/themes";

export function App() {
  useBind();
  useTheme(wood);
  const done = useSound("success", { emphasis: "strong" });
  const failed = useSound("error");
  const busy = useHold("loading");

  async function publish() {
    busy.start();
    try {
      await save();
      done();
    } catch {
      failed();
    } finally {
      busy.release();
    }
  }

  return (
    <>
      <button {...sound("tap")} onClick={publish}>Publish</button>
      <button {...sound({ cue: "tap", emphasis: "subtle" })}>Skip</button>
      <input type="checkbox" data-ruido="toggle" />
    </>
  );
}
```

- `useBind(ref?)` binds the document, or the element in `ref`, while the component is mounted. Call it once, in the root component. `sound()` and plain `data-ruido` attributes do nothing without it.
- `sound(param)` returns the `data-ruido` attributes to spread. Writing the attributes by hand is equivalent: `<button data-ruido="tap" data-ruido-emphasis="subtle">`. A bare `data-ruido` in JSX renders as `"true"`, which ruido reads as "use the default".
- `useSound(cue, options?)` returns a stable function. Options passed when calling it win over the ones passed to the hook.
- `useHold(cue, options?)` returns `{ start, release }` and releases on unmount.
- `useTheme(theme)` sets the active theme in an effect.
- Outside components (stores, API clients, event handlers in plain modules), import `play` and `start` from `@anaarsonist/ruido`. The React entry does not export them.

Define cues, themes and effects at module level, never in a component body: a new object every render defeats voice replacement and effect sharing.

To play when state changes, use the callback that changed it. An effect that watches the state also runs on mount, and on every re-render that touches its dependencies.

## Next.js

`useBind` is a hook, so it needs a client component. Put one in the root layout:

```tsx
"use client";

import { useEffect } from "react";
import { useBind } from "@anaarsonist/ruido/react";
import { restoreSound } from "./sound-settings";

export function Sounds() {
  useBind();
  useEffect(() => {
    restoreSound();
  }, []);
  return null;
}
```

```tsx
import { Sounds } from "./sounds";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Sounds />
        {children}
      </body>
    </html>
  );
}
```

- In Server Components, write the attributes directly: `<Link href="/pricing" data-ruido="tap">`. They are plain HTML attributes and need no import. Keep `@anaarsonist/ruido/react` imports in client components, because that entry imports React hooks.
- `play()`, `start()` and the hooks belong in client components and event handlers. After a Server Action, play from the client code that awaited it.
- Importing ruido on the server is safe and does nothing. `bind()` returns a no-op there and `play()` returns a dead handle.
- With the Pages Router, call `useBind()` in `pages/_app.tsx`.
- Sounds on route change: mark the links, do not play in a route-change effect. The first page load has no gesture and would be dropped anyway.

## React Native and Expo

Needs a ruido newer than 0.2.8 and `react-native-audio-api` 1.x. That library contains native code, so Expo Go can't run it and the app needs a development build.

```sh
npx expo install react-native-audio-api
```

```tsx
import { Pressable, Text } from "react-native";
import { useSound } from "@anaarsonist/ruido/native";

export function Save() {
  const tap = useSound("tap");
  return (
    <Pressable onPressIn={() => tap()}>
      <Text>Save</Text>
    </Pressable>
  );
}
```

- Import everything from `@anaarsonist/ruido/native`: it has the whole core plus `useSound`, `useHold` and `useTheme`. Extra themes still come from `@anaarsonist/ruido/themes`.
- There is no DOM, so `data-ruido` attributes and `bind()` do nothing. Play from `onPressIn`, `onPress` and state callbacks.
- By default iOS plays through the silent switch and stops music from other apps. To respect both, run `AudioManager.setSystemOptions({ ios: { category: "ambient" } })` from `react-native-audio-api` once at startup.
- `localStorage` does not exist, so keep the settings from [Sound settings](#sound-settings) in the app's own storage.

## Vue and Nuxt

```vue
<script setup lang="ts">
import { vSound, useHold, useSound } from "@anaarsonist/ruido/vue";

const done = useSound("success", { emphasis: "strong" });
const busy = useHold("loading");
</script>

<template>
  <button v-sound="'tap'" @click="publish">Publish</button>
  <button v-sound="{ cue: 'open', emphasis: 'subtle' }">Menu</button>
  <input type="checkbox" v-sound="'toggle'" />
</template>
```

- `vSound` binds the document while any element uses it, so there is no separate `bind()` call. A variable named `vSound` in `<script setup>` is available as `v-sound`. Register it once for the whole app with `app.directive("sound", vSound)`.
- `useSound` and `useHold` accept refs for the cue and the options. `useHold` releases before unmount.
- Plain `data-ruido` attributes also work if you call `bind()` yourself, for example in `main.ts` or a client-only Nuxt plugin.
- Import `play` and `start` from `@anaarsonist/ruido` for use in stores and composables.

## Svelte and SvelteKit

```svelte
<script lang="ts">
  import { sound, hold, play } from "@anaarsonist/ruido/svelte";
</script>

<button {@attach sound("tap")} onclick={() => publish().then(() => play("success"))}>Publish</button>
<button {@attach sound({ cue: "toggle", on: "press" })}>Snap</button>
<button {@attach hold("loading")}>Hold me</button>
```

- `sound` and `hold` bind the document for you. `{@attach}` needs Svelte 5.29 and ruido 0.2.5 or newer. With anything older, including Svelte 4, use the same functions as actions: `use:sound={"tap"}`, `use:hold={"loading"}`.
- `hold` starts the cue on pointer down and releases on pointer up, cancel or leave.
- `play` is re-exported. Import `start` and the settings from `@anaarsonist/ruido`.
- In SvelteKit, read the saved preference in `onMount`, not in a load function.

## Press and release

Buttons should sound on the way down and again on the way up. `data-ruido-release` does both (ruido newer than 0.2.3):

```html
<button data-ruido data-ruido-release>Save</button>
```

React: `<button {...sound({ cue: "tap", release: true })}>`. Vue: `v-sound="{ cue: 'tap', release: true }"`. Svelte: `{@attach sound({ cue: "tap", release: true })}`. If the app has a shared button component, put it there.

Left empty, it shapes one cue into a pair: the press two semitones lower, the release three higher at `subtle`. If the theme's cue carries its own `release` (ruido newer than 0.2.6; `tap` in `plastic` does), the press plays as written and that release plays on the way up. With a cue name, `data-ruido-release="select"`, the press plays `data-ruido` and the release plays the named cue, both as written.

A button whose click has its own cue uses that cue as the up, with no `data-ruido-release`:

```tsx
<button
  role="switch"
  aria-checked={on}
  {...sound({ cue: "tap", on: "press", emphasis: "subtle" })}
  onClick={() => {
    play("toggle", { pitch: on ? -2 : 2 });
    setOn(!on);
  }}
/>
```

- When naming a release cue, keep it lighter and higher than the press. Two equal sounds read as a double click.
- Do not name a cue that reports a change, such as `toggle` or `success`. The release plays even when the pointer let go outside the button and nothing was clicked.
- Releasing outside the button still plays the up, as a real button would. A press that turns into a scroll (`pointercancel`) has no up.
- `press` also sounds when a touch scroll starts on the element, so leave rows, cards and long lists on `click`.
- Text fields, checkboxes, radios, selects and ranges ignore it and keep their own trigger.

## Component libraries, portals and state callbacks

- Most component libraries forward unknown props to the element, so `<Dialog.Trigger data-ruido="open">` or `<Button data-ruido="tap">` works. Check that the attribute reaches the DOM before relying on it. If a component swallows props, play from its handler.
- Portalled content (dialogs, menus, toasts) still lives in the document, so document-level `bind()` covers it. A narrower `bind(element)` or `useBind(ref)` does not cover content portalled outside that element.
- Prefer the state callback when a thing can change in more than one way. A dialog closes by its button, by Escape and by a click outside. `onOpenChange={(open) => play(open ? "open" : "close", { emphasis: "subtle" })}` covers all three. Do not also mark the trigger with `open` or `close`, or the button path plays twice. A `subtle` `tap` on `press` is fine: it is the down.
- `bind()` reads the attributes before the element's own handlers run, and plays after they have finished (since 0.2.3). Three things follow:
  - A marked control that removes or disables itself in its own click handler still sounds: a dialog's Close button, a menu item that closes its menu, a toast's dismiss, a row's delete.
  - An attribute computed from state is read in the old state, so name what the click is about to do: `data-ruido={open ? "close" : "open"}`.
  - State changed by an earlier event is already new by the time of the click. A menu that opens on pointer down is the usual case. Play from its state callback.
- Handlers that call `event.stopPropagation()` keep the event from reaching the document, so `bind()` never sees it. Menu items and nested clickable rows often do this. Play from the handler.
- Mark controls, not containers. `data-ruido` on a row or card answers every click inside it, including clicks on unmarked buttons, because the nearest marked ancestor decides. A marked element whose trigger does not match the event stays silent and does not pass the event up to a marked parent.
- Toasts: play where the toast is created, with the cue that matches its kind. A toast that reports a result the user just caused needs `success` or `error`, not `notify`.

## Sound settings

ruido stores nothing and has no events, so keep the state where the UI can read it. Framework-free version:

```ts
import { play, setEnabled, setVolume, unlock } from "@anaarsonist/ruido";

const KEY = "sound";

interface Saved {
  on: boolean;
  volume: number;
}

function read(): Saved {
  try {
    return { on: true, volume: 1, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    return { on: true, volume: 1 };
  }
}

export function restoreSound(): Saved {
  const saved = read();
  setEnabled(saved.on);
  setVolume(saved.volume);
  return saved;
}

export async function setSound(on: boolean): Promise<void> {
  localStorage.setItem(KEY, JSON.stringify({ ...read(), on }));
  setEnabled(on);
  if (!on) return;
  await unlock();
  play("toggle");
}

export function setSoundVolume(volume: number): void {
  localStorage.setItem(KEY, JSON.stringify({ ...read(), volume }));
  setVolume(volume);
}
```

- Call `restoreSound()` once on the client at startup, and `setSound()` from the switch's own click handler. `unlock()` resolves `true` only when it ran inside a tap, click or key press.
- Turning sound on plays a cue so the person hears that it worked. Turning it off is silent. Do not mark the switch with `data-ruido` as well, or turning on plays twice.
- On a volume slider, play a cue on release (`change`), not on every `input` event.
- `setVolume` takes 0 to 1 and is the master level after the output chain, so `0.5` is half as loud. `isEnabled()` and `getVolume()` read the current values. `stopAll()` fades everything that is ringing.
- Sound is on by default in ruido. Defaulting to off and letting people opt in is a one-line change to `read()`; it suits products used in shared or quiet places. Whichever default you choose, say so.
- If the app already has a settings store or a preferences API, put `on` and `volume` there and call `setEnabled` and `setVolume` when they change.

A switch in React:

```tsx
import { useEffect, useState } from "react";
import { restoreSound, setSound } from "./sound-settings";

export function SoundSwitch() {
  const [on, setOn] = useState(true);

  useEffect(() => {
    setOn(restoreSound().on);
  }, []);

  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => {
        setOn(!on);
        void setSound(!on);
      }}
    >
      Sound
    </button>
  );
}
```

## Themes in an app

```ts
import { registerTheme, setTheme } from "@anaarsonist/ruido";
import { synth, wood } from "@anaarsonist/ruido/themes";

setTheme(wood);
registerTheme(synth);
```

- `glass` ships in the core and is active by default. `wood` and `synth` are separate imports, so an app that never imports them does not pay for them.
- A theme name works in `data-ruido-theme`, `setTheme("name")` and `{ theme: "name" }` only after its object has been registered. Passing the object to `setTheme()` or `play()` registers it. `registerTheme()` registers without switching.
- `data-ruido-theme` is inherited, so one attribute gives a whole section its own material:

```html
<section data-ruido-theme="synth">
  <button data-ruido>Generate</button>
</section>
```

- `play("tap", { theme: synth })` uses a theme for one play. `listThemes()` returns the registered names.
- To tie the sound theme to the app's colour theme, call `setTheme` where the colour theme changes.

## Reference

### Attributes

| Attribute             | Meaning                                                              |
| --------------------- | -------------------------------------------------------------------- |
| `data-ruido`          | The cue. Empty uses the trigger's default cue.                       |
| `data-ruido-on`       | `click`, `press`, `change`, `key`, `hover` or `focus`. Inferred.     |
| `data-ruido-release`  | Sounds on press and on release. Empty, or the cue for the release.   |
| `data-ruido-emphasis` | `subtle`, `normal` or `strong`. Inherited from ancestors.            |
| `data-ruido-theme`    | A registered theme name. Inherited from ancestors.                   |
| `data-ruido-volume`   | 0 to 1, this element only.                                           |
| `data-ruido-pitch`    | Semitones up or down, this element only.                             |

`attrs(param)` and React's `sound(param)` build these from `"cue"` or `{ cue, on, release, emphasis, theme, volume, pitch }`.

### Triggers

| `data-ruido-on` | Plays on                                       | Default cue | Inferred for                                          |
| --------------- | ---------------------------------------------- | ----------- | ----------------------------------------------------- |
| `click`         | `click`, so Enter and Space on a button count  | `tap`       | Everything not listed below                           |
| `key`           | `keydown` that edits text                      | `type`      | Text inputs, textareas, contenteditable               |
| `change`        | `change`                                       | `select`    | Selects, checkboxes, radios, ranges, date and file    |
| `press`         | `pointerdown`, Enter or Space                  | `tap`       | Buttons and links with `data-ruido-release`           |
| `hover`         | The mouse entering the element                 | `select`    | Never                                                 |
| `focus`         | `focusin`                                      | `select`    | Never                                                 |

- One event plays at most one cue, and the innermost marked element decides.
- `press` fires earlier than `click` and feels snappier on things that act on pointer down. It replaces the click trigger for that element. Pair it with a release sound: see [Press and release](#press-and-release).
- Typing: printable keys, Space, Enter, Backspace and Delete play. Space is a little lower, Backspace lower still, Enter plays at strong emphasis. A `type` cue with `keys` overrides single keys (ruido newer than 0.2.5): `keys: { Enter: { pitch: -5 }, Space: { layers: [...] } }`. Shortcuts, arrows, modifiers, IME composition and held keys do not play.

### Play options

`play(cue, options)`, `start(cue, options)`, the hooks and `renderToBuffer` all take these:

| Option     | Type                               | What it does                                    |
| ---------- | ---------------------------------- | ----------------------------------------------- |
| `emphasis` | `"subtle" \| "normal" \| "strong"` | Which arrangement of the cue plays.             |
| `volume`   | 0 to 1                             | Scales this play only.                          |
| `pitch`    | semitones                          | Shifts every pitched layer and filter.          |
| `pan`      | -1 to 1                            | Places the cue left or right.                   |
| `theme`    | registered name or theme object    | The material for this play only.                |
| `delay`    | seconds                            | Schedules the cue later.                        |
| `stretch`  | multiplier                         | Lengthens or shortens every envelope and glide. |

`pitch` is a cheap way to make one cue carry more: a rating that climbs two semitones per star, a switch that sits a little higher when on than off, a list whose items step up as they are added. Keep steps small (1 to 3 semitones) and stay within about an octave.

`play()` and `start()` return a handle: `playing`, `release()` and `stop()`. `play()` lets go by itself; `start()` holds any sustained layers until `release()`. A cue with no sustained layer simply plays through under `start()`.

### Behaviour worth knowing

- One lazy `AudioContext`, suspended when idle and resumed by the next cue.
- A cue played again fades out its previous play unless it is `retrigger: "stack"` (the built-in `success` and `notify` stack). At most 32 voices; the oldest is stolen.
- Each cue has a `minInterval` (20 ms by default, 35 ms for `type`); plays inside it are dropped.
- Frequent built-in cues (`tap`, `type`, `select`) vary slightly in pitch and force on every play.

## My sound isn't playing

Work down the list. Each item is silent when it goes wrong.

1. **Is sound enabled?** `isEnabled()` and `getVolume()`. Check what the saved preference restored.
2. **Has there been a gesture?** Nothing plays before the first tap, click or key press on the page.
3. **Does the cue exist in the theme in effect?** A misspelled name is a no-op in `play()` and falls back to the default cue in markup. Custom cue names exist only in the themes that define them. In the console, `play("name").playing` is `false` at once for an unknown cue.
4. **Is the theme registered?** A `data-ruido-theme` or `setTheme("name")` with an unregistered name keeps the current theme.
5. **Is anything bound?** React's `sound()` and bare attributes need `useBind()` or `bind()` once. Check it is not bound to a subtree that excludes the element (portals).
6. **Does the event reach the document?** Look for `stopPropagation()` on the element or its ancestors.
7. **Does the trigger match?** `data-ruido` on a text input plays on keys, not clicks. On a checkbox it plays on `change`. A `<div>` with a click handler is a click trigger.
8. **Is it disabled?** `:disabled`, an ancestor with `aria-disabled="true"`, or a password field.
9. **Is another marked element nearer?** The innermost one answers, and if its trigger does not match, nothing plays.
10. **Is ruido older than 0.2.3?** Older versions read the attributes after the click handlers, so a control that unmounts or disables itself is silent and a cue computed from state is the wrong one. Update the package.
11. **Was it rate limited or replaced?** The same cue twice within its `minInterval` plays once, and a replay cuts the previous one short.
12. **Held sound stuck on?** A `start()` whose `release()` is skipped on an error path. Release in `finally`.
