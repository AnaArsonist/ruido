# ruido

[![npm version](https://img.shields.io/npm/v/@anaarsonist/ruido)](https://www.npmjs.com/package/@anaarsonist/ruido)
[![gzip size](https://img.shields.io/badge/gzip-~10KB-brightgreen)](https://www.npmjs.com/package/@anaarsonist/ruido)
[![license](https://img.shields.io/badge/license-MIT-blue)](https://github.com/AnaArsonist/ruido/blob/main/LICENSE)

ruido is a programmable sonic design system for the web.

Start with a [theme](https://ruido.ana.sh/docs/themes) or [soundpack](https://ruido.ana.sh/soundpacks) and give your site a signature sound. You write the sounds in code and the browser synthesises them live with Web Audio. No audio files, zero runtime dependencies.

**[Docs and playground →](https://ruido.ana.sh)**

Every cue is a stack of layers (tones, FM voices, filtered noise, struck modal objects), each with its own envelope, filter, modulation and pan. Cues can carry effects, themes carry a shared space, and all three are open: you can define your own layers, cues, effects and themes with the same API the built-ins use.

```sh
bun add @anaarsonist/ruido
# or: npm install @anaarsonist/ruido · pnpm add @anaarsonist/ruido · yarn add @anaarsonist/ruido
```

## Quick start

```html
<button data-ruido>Save</button>
<input data-ruido placeholder="Search" />
<select data-ruido>…</select>
<button data-ruido="open">Show details</button>
```

```ts
import { bind, play } from "@anaarsonist/ruido";

bind();

play("success", { emphasis: "strong" });
```

`bind()` picks the event from the element: buttons and links play on click, text fields on keys that edit text, selects, checkboxes and radios on change. Override it with `data-ruido-on="press | click | change | key | hover | focus"`.

Give a button separate sounds for down and up with `data-ruido-release`. It makes a button feel much more physical:

```html
<button data-ruido data-ruido-release>Save</button>
```

The release is the same cue played lighter and higher, unless the cue has a `release` sound of its own.

| Attribute             | Meaning                                                   |
| --------------------- | --------------------------------------------------------- |
| `data-ruido`          | The cue name. Empty uses the trigger's default.           |
| `data-ruido-on`       | Which interaction plays it.                               |
| `data-ruido-release`  | Plays on press and again on release. Empty shapes one cue into both; a cue name plays that cue on release. |
| `data-ruido-emphasis` | `subtle`, `normal` or `strong`. Inherited from ancestors. |
| `data-ruido-theme`    | A registered theme name. Inherited from ancestors.        |
| `data-ruido-volume`   | 0–1 for this element.                                     |
| `data-ruido-pitch`    | Semitones up or down.                                     |

## Cues

`tap`, `type`, `select`, `toggle`, `open`, `close`, `success`, `warning`, `error`, `notify`, `loading`.

A `type` cue can change or replace the sound of single keys: `keys: { Enter: { pitch: -5 }, Space: { layers: [...] } }`.

Every theme carries all eleven, and they are matched by measured loudness so switching themes changes the material, not the volume. Emphasis rearranges a cue rather than just turning it up: `subtle` drops ornament layers and `strong` adds a layer only it plays.

## Held sounds

Envelopes have a real sustain stage, so a cue can ring for as long as something is happening:

```ts
import { start } from "@anaarsonist/ruido";

const busy = start("loading");
await upload();
busy.release();
```

`play()` on a sustained cue holds it for the layer's `hold` time and lets go on its own.

## Themes

```ts
import { setTheme } from "@anaarsonist/ruido";
import { wood, synth } from "@anaarsonist/ruido/themes";

setTheme(wood);
play("tap", { theme: synth });
```

| Theme   | Character                                                                   |
| ------- | --------------------------------------------------------------------------- |
| `glass` | Default. Glass bars, small knocks, air. Bundled with the core.              |
| `wood`  | Marimba and wood blocks, felt mallets, a warm, damped room.                 |
| `synth` | FM bells and sweeps, a filtered pad, echo on outcomes, saturation on error. |
| `plastic` | Dry key and switch clicks with their own release, short knocks for results. |

## Make your own

```ts
import { defineCue, defineTheme, glass, play, setTheme } from "@anaarsonist/ruido";
import { fm, noise, struck } from "@anaarsonist/ruido/layers";
import { hall } from "@anaarsonist/ruido/effects";

const bell = defineCue({
  effects: [hall({ mix: 0.3 })],
  layers: [
    fm({ frequency: 660, ratio: 3.5, index: 3.5, indexTo: 0.2, decay: 1.6, peak: 0.06, vibrato: { rate: 5, depth: 6, delay: 0.3 } }),
    struck({ frequency: 1320, material: "bell", decay: 1.4, peak: 0.04 }),
    noise({ type: "highpass", frequency: 6000, decay: 0.01, peak: 0.08 }),
  ],
});

play(bell);

setTheme(defineTheme({ name: "mine", extends: glass, cues: { notify: bell } }));
```

Each plugin family has a barrel, so one import autocompletes every name in it:

```ts
import { tone, fm, noise, struck, impact, materials, knock, tick, click, air, thud } from "@anaarsonist/ruido/layers";
import { reverb, room, hall, echo, saturate } from "@anaarsonist/ruido/effects";
import { glass, wood, synth, plastic } from "@anaarsonist/ruido/themes";
```

Every name is also at its own path (`@anaarsonist/ruido/layers/fm`, `@anaarsonist/ruido/effects/reverb`, …) if you prefer one import per plugin. Both tree-shake the same.

### Layers

| Import                             | Layer                                                                                          |
| ---------------------------------- | ---------------------------------------------------------------------------------------------- |
| `@anaarsonist/ruido/layers/tone`   | `tone()`: an oscillator with glide, detune, vibrato, tremolo and an optional filter.           |
| `@anaarsonist/ruido/layers/fm`     | `fm()`: a two-operator FM voice whose index can decay, for bells, plucks and metallic hits.    |
| `@anaarsonist/ruido/layers/noise`  | `noise()`: white, pink or brown noise through a sweepable filter.                              |
| `@anaarsonist/ruido/layers/struck` | `struck()`: a struck object built from its modes: `glass`, `marimba`, `bell`, `metal`, `wood`. |
| `@anaarsonist/ruido/layers/impact` | `impact()`: a click or knock as dozens of short-lived partials, rendered once and replayed.    |
| `@anaarsonist/ruido/layers/kit`    | `knock()`, `tick()`, `click()`, `air()`, `thud()`: small building blocks for UI sounds.        |

Every layer accepts `attack`, `decay`, `sustain`, `release`, `hold`, `peak`, `offset`, `pan`, `from` (the lowest emphasis it plays at) and `effects` (a chain for that layer alone, before the cue's own effects). Layers built by one helper call, like the partials of a `struck()`, share one chain. `impact()` is the exception: its bands are its envelope, so it takes only `peak`, `offset`, `pan`, `from` and `effects`.

A new layer type is a function that returns `defineLayer(kind, options, defaults, render)`. `render` gets the audio context, start time and the play's pitch, force and stretch. `buildChain()` gives you the envelope, filter, tremolo and pan for free.

### Effects

| Import                                | Effect                                                                   |
| ------------------------------------- | ------------------------------------------------------------------------ |
| `@anaarsonist/ruido/effects/reverb`   | `reverb()`, `room()`, `hall()`: a generated stereo impulse with damping. |
| `@anaarsonist/ruido/effects/echo`     | `echo()`: a ping-pong delay with a filtered feedback loop.               |
| `@anaarsonist/ruido/effects/saturate` | `saturate()`: tanh drive with a tone control.                            |

Send effects (reverb, echo) are built once per audio context and shared by every play that uses the same effect, so they cost almost nothing per play; once nothing has used one for longer than its tail, it is released and rebuilt on next use. Insert effects (saturate) are built for each play. A list of effects, on a cue or a layer, runs in order: each insert processes what came before it, and each send taps the signal at its position in the list, so a send placed before an insert hears the dry sound. A theme's `space` is the send every cue in it rings into, after the cue's effects; `room` on a cue scales how much.

### Offline rendering

```ts
import { renderToBuffer } from "@anaarsonist/ruido";

const buffer = await renderToBuffer("success", { theme: "wood", emphasis: "strong" });
```

Renders any cue through the same graph into an `AudioBuffer`, for waveforms, previews, tests or exporting. Cues vary a little on every render; pass a whole number as `seed` to get the same variation each time: `renderToBuffer("tap", { seed: 1984 })`.

## Frameworks

```tsx
import { useBind, useHold, useSound, sound } from "@anaarsonist/ruido/react";

useBind();
const save = useSound("success");
const busy = useHold("loading");

<button {...sound({ cue: "tap", emphasis: "subtle" })}>Skip</button>;
```

```vue
<script setup>
import { vSound, useSound } from "@anaarsonist/ruido/vue";
</script>

<button v-sound="'open'">Open</button>
```

```svelte
<script>
  import { sound, hold } from "@anaarsonist/ruido/svelte";
</script>

<button {@attach sound("tap")}>Save</button>
<button {@attach hold("loading")}>Hold me</button>
```

`{@attach}` needs Svelte 5.29 or newer. On older versions, use the same functions as actions: `use:sound={"tap"}`.

### React Native

React Native has no Web Audio, so `@anaarsonist/ruido/native` plays its cues through [react-native-audio-api](https://docs.swmansion.com/react-native-audio-api/). That library contains native code, which means an Expo app needs a development build because Expo Go doesn't include it.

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

By default, iOS plays the cues even when the silent switch is on, and it stops music from other apps. Run this once when your app starts if you want iOS to respect the silent switch and keep the music playing:

```ts
import { AudioManager } from "react-native-audio-api";

AudioManager.setSystemOptions({ ios: { category: "ambient" } });
```

You can import everything from the core here, along with `useSound`, `useHold` and `useTheme`. React Native has no DOM, so `bind()` does nothing and you play cues from your event handlers instead. Some `strong` cues are up to 2.5 dB louder than on the web because react-native-audio-api has no compressor.

## Settings

`setVolume(0–1)`, `setEnabled(boolean)`, `unlock()` (call it in the click that turns sound on), `stopAll()`. Nothing is persisted; your app owns the controls.

## Behaviour

- One lazy `AudioContext`, suspended when idle (after any reverb tail has rung out) and resumed on the next cue.
- A cue played again releases its previous voice instead of stacking, unless it is `retrigger: "stack"`. A global cap of 32 voices steals the oldest.
- Frequent cues vary a little on every play: pitch and force move together, so a harder hit is louder and brighter.
- Output runs through a subsonic cut, a gentle compressor and a soft clipper, then the master volume, so `setVolume(0.5)` is always half as loud.
- ESM only and safe to import on the server. Only the native entry has side effects.

## Credits

Ruido's structure follows [torph](https://github.com/lochie/torph): a small core, opt-in plugins at their own import paths, and thin framework adapters. Several sound-design ideas come from [Cuelume](https://github.com/danielwh2/cuelume) (MIT): the inharmonic mode ratios for struck bars, upper modes dying faster than the fundamental, the knock that drops into pitch, emphasis as arrangement rather than volume, and loudness-matched themes.

## License

MIT
