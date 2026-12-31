---
name: ruido
description: Add interaction sounds to a website or web app with ruido (@anaarsonist/ruido), and design custom cues and themes for it. Use this skill whenever the user mentions ruido, `data-ruido` or `@anaarsonist/ruido`, and whenever a project that depends on ruido needs UI sounds, audio feedback, click, tap or typing sounds, success, error or notification chimes, a loading hum, a mute or volume control, or a sound that "isn't playing". Also use it to make, tune or describe a sound ("a softer tap", "a warmer success", "a theme that sounds like paper"), to write a layer, effect or theme, or to match a cue's loudness, even if the user never says "ruido".
---

# ruido

ruido plays short interface sounds that are synthesised live with Web Audio. There are no audio files. A **cue** is a named interface job (`tap`, `success`, `error`…), a **theme** gives every cue a material (glass, wood, synth, plastic), and **emphasis** says how much the moment matters.

The package is `@anaarsonist/ruido`, ESM only, safe to import on the server.

| Import                       | What is there                                                                      |
| ---------------------------- | ---------------------------------------------------------------------------------- |
| `@anaarsonist/ruido`         | `bind`, `play`, `start`, settings, `defineCue`, `defineTheme`, `glass`             |
| `@anaarsonist/ruido/react`   | `useBind`, `useSound`, `useHold`, `useTheme`, `sound`                              |
| `@anaarsonist/ruido/vue`     | `vSound`, `useSound`, `useHold`                                                    |
| `@anaarsonist/ruido/svelte`  | `sound`, `hold`, `play`                                                            |
| `@anaarsonist/ruido/layers`  | `tone`, `fm`, `noise`, `struck`, `impact`, `knock`, `tick`, `click`, `air`, `thud` |
| `@anaarsonist/ruido/effects` | `reverb`, `room`, `hall`, `echo`, `saturate`                                       |
| `@anaarsonist/ruido/themes`  | `glass`, `wood`, `synth`, `plastic`                                                |

This skill was written against ruido 0.2. `impact`, a cue's own `release` and the `plastic` theme need a ruido newer than 0.2.6. The installed package is the source of truth for names and types: `node_modules/@anaarsonist/ruido/README.md` and `dist/*.d.ts`. What this skill adds is the judgment the README leaves out, and the list of mistakes that make no error and no sound.

## Which kind of work is this?

- **Wiring sounds into an app** is most requests. Use the built-in cues and a built-in theme. Follow the section below, and read `references/wiring.md` for the framework you are in.
- **Designing sounds** is making or changing cues, layers, effects or themes. Read `references/sound-design.md` first: how to keep a sound from reading as generated, what frequency ranges, intervals, envelopes and materials say to a listener, a words-to-parameters table, and a script that measures what you cannot hear. `references/cues.md` takes the eleven built-in cues one by one: the job, how each theme builds it, and what to keep in your own.

Do not design custom cues when the user only asked for sounds. The built-in themes are tuned and loudness-matched; a new cue is neither until someone has listened to it.

## Wiring sounds into an app

### 1. Set up once

Install the package and bind once at the root of the app. `bind()` listens on the document and plays a cue for any element marked `data-ruido`, including elements added later, so it never needs calling per component.

```ts
import { bind } from "@anaarsonist/ruido";

bind();
```

In React call `useBind()` in the root component. `sound()` only returns attributes, so it still needs that one `useBind()`. Vue's `v-sound` and Svelte's `{@attach sound()}` bind for you. In Next.js App Router the hook lives in a small client component rendered by the root layout. `references/wiring.md` has each setup.

Pick the theme that fits the product and set it once at startup: `glass` (the default: bright, neutral, clean), `wood` (warm and damped, for calm or editorial products), `synth` (electronic, for tools, games and anything that wants to feel like software) or `plastic` (dry key and switch clicks, for products that should feel physical). Say which one you picked so the user can swap it.

### 2. Decide what gets a sound

A cue names the job, not the sound, so choose by what happened. `references/cues.md` has a section on each cue for the cases this table does not settle.

| What happened                                            | Cue                | Emphasis                             |
| -------------------------------------------------------- | ------------------ | ------------------------------------ |
| A button or link that does something                     | `tap`              | `subtle` for secondary and icon ones |
| Picking among options: tabs, menu items, segments, radio | `select`           |                                      |
| Flipping one thing: switch, checkbox, like, pin          | `toggle`           |                                      |
| A dialog, drawer, popover or menu appearing or leaving   | `open` / `close`   | `subtle` for small popovers          |
| Typing in a text field                                   | `type`             | automatic, see below                 |
| It worked, quietly: saved, copied, synced                | `success`          | `subtle`                             |
| It worked and it matters: published, paid, sent          | `success`          | `strong`                             |
| It half worked, or needs attention before going on       | `warning`          |                                      |
| It failed or was refused                                 | `error`            |                                      |
| Something arrived that the user did not ask for just now | `notify`           |                                      |
| The user is waiting on work: upload, export, build       | `start("loading")` | `release()` when it ends             |

**Interactions go in markup, results go in code.** A click is known to the element, so mark the element. A result is only known to the code that got it, so play it there, in the branch where it actually happened:

```tsx
<button data-ruido="tap" data-ruido-release onClick={publish}>
  Publish
</button>
```

```ts
import { play, start } from "@anaarsonist/ruido";

async function publish() {
  const busy = start("loading");
  try {
    await save();
    play("success", { emphasis: "strong" });
  } catch {
    play("error");
  } finally {
    busy.release();
  }
}
```

**Give buttons a down and an up.** A real button makes one sound going in and another coming back, and splitting them makes a bigger difference to how an interface feels than any change of cue. A single sound on `click` arrives only after the finger has lifted, so it feels late. Do this for buttons by default:

- **Add `data-ruido-release`** next to `data-ruido`. The press plays the cue a little lower, and the release plays it lighter and higher. When the theme's cue carries its own release sound, as `tap` in `plastic` does, that plays on the way up instead. In React it is `sound({ cue: "tap", release: true })`.
- **It needs a ruido newer than 0.2.3.** Older versions ignore the attribute without an error and play one sound on click. Check that `node_modules/@anaarsonist/ruido/README.md` mentions `data-ruido-release`, and update the package if it does not.
- **When the click has its own cue** (`toggle`, `select`, `open`, `close`, an instant `success`), that cue is the up. Put a `subtle` `tap` on the way down with `data-ruido-on="press"`, play the cue from the click handler, and leave out `data-ruido-release`, or two sounds land together on release.
- **Leave it off** links in text, and rows, cards and list items people scroll by touch: `press` fires as the finger lands, before the browser knows it is a scroll.

Playing `success` on the click of a submit button is the most common mistake: it congratulates people for requests that then fail.

**One moment, one sound.** Down and up are two moments; everything else that happens together gets one cue. When a control's result is instant (copy to clipboard, add a tag), `play("success", { emphasis: "subtle" })` from the click handler is the up, with no second `tap` on release to land on top of it. When a state can change in several ways (a dialog closes by button, Escape or a click outside), play from the state-change callback, such as `onOpenChange`, and give the trigger at most the quiet down on `press`. Marked with `open` or `close` as well, the button path plays twice and the Escape path not at all. The same goes for a button that opens and closes something: `onClick={() => { play(open ? "close" : "open"); setOpen(!open); }}`.

**Defaults follow the element**, so `data-ruido` with no value is often enough: buttons and links play `tap` on click, text fields play `type` on keys that edit text, and selects, checkboxes, radios and ranges play `select` on change. A checkbox or switch therefore needs `data-ruido="toggle"` written out. `data-ruido-emphasis` is inherited, so one attribute on a toolbar quiets everything in it.

**Leave most things silent.** When everything makes a sound, no sound means anything, and people turn the whole thing off. Start with results, then the primary actions and state changes people make on purpose. Leave these alone unless asked:

- Hover, focus and scroll.
- Links in running text and navigation that simply loads a page.
- Anything that repeats many times a second: streamed tokens, progress ticks, live counters, drag moves. Play one cue when the work ends.
- Background refreshes and anything on page load. The browser blocks audio before the first tap or key press, so those cues are dropped anyway.
- Typing, beyond the one or two short fields that define the product (search, a command palette, a chat composer). `type` is the most frequent sound an app can make, and it is tiring in long forms and editors. Password fields never play.

Never let sound be the only signal. Every cue should have something visible next to it.

### 3. Give people a way to turn it off

There is no system setting for interface sounds, so the app's own switch is the only way out short of muting the device. ruido stores nothing: `setEnabled()` and `setVolume()` last until reload, and the app owns the control and the saved preference.

```ts
import { play, setEnabled, unlock } from "@anaarsonist/ruido";

const KEY = "sound";

export function restoreSound(): boolean {
  const on = localStorage.getItem(KEY) !== "off";
  setEnabled(on);
  return on;
}

export async function setSound(on: boolean): Promise<void> {
  localStorage.setItem(KEY, on ? "on" : "off");
  setEnabled(on);
  if (!on) return;
  await unlock();
  play("toggle");
}
```

Call `setSound` from the click handler of the switch: `unlock()` only works inside a tap, click or key press, and playing a cue as sound turns on is the confirmation that it did. Read `localStorage` on the client only (an effect or `onMount`), never during server render. If the app already has a settings store, keep the preference there instead of adding a second one.

### 4. Check it, because you cannot hear it

Typecheck first, then check the things types do not catch. Cue names are typed as any string, so a misspelling compiles:

```sh
grep -rnoE "data-ruido=\"[^\"]*\"|(play|start|useSound|useHold|renderToBuffer)\(\s*\"[^\"]+\"" src
```

Every name that comes back must be one of the eleven built-ins (`tap`, `type`, `select`, `toggle`, `open`, `close`, `success`, `warning`, `error`, `notify`, `loading`) or a cue the active theme defines. Then walk the list below. If you have a browser, `play("name").playing` is `false` straight away when the cue is unknown or sound is disabled.

Tell the user what you could not verify. You wired the sounds; they are the one who can listen.

## What fails without an error

ruido never throws while playing. That is right for a UI, and it means every one of these is silent:

- **A misspelled or unknown cue.** `play("sucess")` returns a dead handle. `data-ruido="sucess"` falls back to the element's default cue, so a button still taps and looks fine.
- **A custom cue that is not in the theme in effect.** Names are looked up in the theme used for that play. Add the cue to the theme with `defineTheme({ name, extends: glass, cues: { ping } })` and `setTheme` it, or pass the cue object itself: `play(ping)`.
- **A theme name nobody registered.** Only `glass` is known at start. `data-ruido-theme="wood"`, `setTheme("wood")` and `{ theme: "wood" }` do nothing until the theme object has been passed to `registerTheme(wood)`, `setTheme(wood)` or `play()` once.
- **Audio before the first gesture.** Cues played on load or on mount are dropped.
- **An event that never reaches the document.** A handler that calls `stopPropagation()` hides the click from `bind()`. Play from that handler instead.
- **`data-ruido-release` where it does not apply.** Text fields, selects, checkboxes, radios, ranges and anything with `data-ruido-on` set to something other than `press` ignore it, and so does ruido 0.2.3 or older.
- **State read at the wrong moment.** Since 0.2.3 `bind()` reads the attributes before the element's own handlers run and plays after them. A button that removes or disables itself on click therefore still sounds, and an attribute computed from state is read in its old state: write `data-ruido={open ? "close" : "open"}`, naming what the click is about to do. The exception is state that an earlier event already changed, such as a menu that opens on pointer down. Its click reads the new state, so play from the state callback. In 0.2.2 and older, attributes were read after the handlers, and self-removing buttons were silent.
- **A marked container.** The nearest marked ancestor answers, so `data-ruido` on a card or row sounds for every click inside it, including on unmarked buttons. Mark the controls, not their containers.
- **Disabled controls**, anything inside `aria-disabled="true"`, and password fields.
- **The same cue twice at once.** A replay inside the cue's `minInterval` is dropped, and otherwise it fades out the previous play rather than stacking, unless the cue is `retrigger: "stack"`.
- **`start()` with no `release()`.** A held cue rings until released. Release in `finally`, and on unmount (`useHold` does that for you).
- **Effects made inside a function.** `reverb`, `room`, `hall` and `echo` are shared by object identity. Create each once at module level. Created in a component body or per play, every call builds a new reverb.
- **A cue whose every layer has `from`.** Nothing is left at `subtle`, so it plays nothing there.

## Designing sounds

Read `references/sound-design.md`. In short:

1. Get the sound in words: the job it does, the material, the mood, how often it plays.
2. Turn the words into register, contour, envelope and material. Meaning sits between 400 Hz and 3 kHz; higher is lighter and more positive, lower is heavier and more serious; rising opens and falling closes; a fast attack is hard and a long ring is precious. The reference has the full tables.
3. Start from the built-in cue that does the same job (`references/cues.md`) and change what the words ask for. Extend a built-in theme and override a few cues before writing all eleven.
4. Check the draft against "Sounding like an object, not a generator" in the reference. A pitched note with reverb on every click is the sound of a generated interface: keep clicks short, dry and unpitched, build them with `impact`, and keep pitch for results. If the user points at a recording, measure it and match the numbers.
5. Keep cues and themes in one module that imports only from ruido, such as `src/sounds.ts`, with effects at module level.
6. Measure with `scripts/measure.mjs` (in this skill's folder): it renders each cue offline, prints its length, peak, loudness and brightness next to the built-in doing the same job, suggests the `gain` that matches them, and can write WAV files.
7. Hand the user something to listen to and ask. Numbers say how long and how loud, never whether it sounds good. The playground at https://ruido.ana.sh/playground is where they can adjust a cue by ear and copy it back out as code.

## Reference files

- `references/wiring.md`: setup for plain HTML, React, Next.js, Vue and Svelte, separate press and release sounds, component libraries and portals, a sound settings pattern, every attribute, trigger and play option, and a checklist for "my sound isn't playing".
- `references/cues.md`: the eleven cues one at a time. The job, where it belongs in an app, how glass, wood and synth each build it, what to keep when building your own, and measured length and loudness targets.
- `references/sound-design.md`: the habits that make a sound read as generated and what a real click measures, what frequencies, intervals, envelopes and materials signal, words to parameters, every layer, effect, cue and theme option, worked examples, and how to use the measuring script.
