# Designing sounds with ruido

Contents:

- [How to work](#how-to-work)
- [Sounding like an object, not a generator](#sounding-like-an-object-not-a-generator)
- [What frequencies say](#what-frequencies-say)
- [What motion and intervals say](#what-motion-and-intervals-say)
- [What envelopes and spectra say](#what-envelopes-and-spectra-say)
- [Materials](#materials)
- [From the user's words to parameters](#from-the-users-words-to-parameters)
- [Cues](#cues)
- [Layers](#layers)
- [Effects](#effects)
- [Themes](#themes)
- [Worked examples](#worked-examples)
- [Measuring](#measuring)
- [Writing a new layer or effect](#writing-a-new-layer-or-effect)

`references/cues.md` describes each of the eleven built-in cues: the job, how the built-in themes build it, and what to keep in your own. Read it before replacing or imitating one.

## How to work

You cannot hear what you write. Everything below is a way to get a good first draft from words, check the parts that can be checked with numbers, and then put the sound in front of the person who can listen.

1. **Get the sound in words.** What job does it do (which of the eleven is it nearest to)? What should it be made of? What mood? How often will it play? If the user gave only a mood, pick a material and say which. If they pointed at a recording or a product, measure it: see [Matching a reference](#matching-a-reference).
2. **Start from a built-in.** Find the cue that does the same job in `references/cues.md` and change only what the words ask for. For a signature sound, extend a built-in theme and override two to four cues (usually `tap`, `success`, `notify`, `error`) before writing all eleven.
3. **Choose a palette before writing cues.** One or two materials, five or six pitches from one scale, one space. Cues that share these sound like one product.
4. **Write it in its own module**, such as `src/sounds.ts`, importing only from ruido. Effects go at module level.
5. **Measure** with `scripts/measure.mjs`, match the loudness of the built-in doing the same job, and check all three emphasis levels.
6. **Hand it over to be heard.** Write WAV files with `--wav`, or tell the user where to trigger it in the app. Point them to https://ruido.ana.sh/playground to adjust by ear and copy the result back as code. Say plainly that you have not heard it.
7. **Revise from their words** with the table further down. Change one thing at a time so they can tell what moved.

## Sounding like an object, not a generator

A draft made from words alone comes out the same way each time: a clean pitched note on a pleasant interval, ringing into reverb. One cue like that is fine. Eleven of them sound like every other generated interface, and people notice that before they notice the product. Unless the user asked for chimes, check a draft against these habits.

| Habit                                                 | What it sounds like             | Do instead                                                                                                                             |
| ----------------------------------------------------- | ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| A pitched note on every interaction cue               | A chime on each click           | Keep pitch for results. Build `tap`, `type`, `select` and `toggle` with nothing that rings past 30 ms.                                 |
| Long decays and `shimmer` on cues that play often     | A music box                     | Under 60 ms heard for a click, most of it in the first 20. Save ringing for `notify`.                                                  |
| Reverb on interaction cues                            | A sound effect placed in a hall | `room: 0` on clicks. A button is heard dry and close.                                                                                  |
| One burst whose bands all start and stop together     | A blip                          | Let the bands die at different speeds: highs in 2 to 5 ms, mids in 10 to 20, a low thump that arrives a few ms late and lasts 20 to 60. |
| A handful of pure tones as the body of a click        | A tuned bloop                   | A real click is dozens of short resonances at once. Use `impact`.                                                                      |
| A sine `knock` alone as the tap                       | The stock synth tap             | Put it under a click as weight, at `from: "normal"` or `"strong"`. It is never the identity.                                           |
| Narrow noise bursts as the body                       | Level jumps about 5 dB per hit  | Tones or `impact` for the body. Wide noise (`q` under 1) for the contact only.                                                         |
| The same waveform on every play                       | A stamp                         | `vary` on anything frequent. `impact` also picks one of several takes.                                                                 |
| The release as the press played higher                | A toy                           | Give the cue its own `release`: lighter, no thump, a different body.                                                                   |
| Three or four rising notes for every result           | A game reward                   | Two notes, short and dry: decays of 80 to 250 ms and little room.                                                                      |

### What a real click measures

Real buttons, heard close, measure like this: mechanical and rubber-dome keys, mouse buttons, gamepad buttons and switches. Aim a click at these numbers.

- **Length.** Heard for 7 to 55 ms. It falls 20 dB in 2 to 22 ms, and most rise in under 1 ms.
- **Where the energy is.** The spectral centre is 1.2 to 2.5 kHz for keys, 1.4 to 7 kHz for gamepad buttons, 7 to 13 kHz for mouse buttons and 400 to 600 Hz for rubber buttons. No band holds a note.
- **Bands die at different speeds.** Above 6 kHz is mostly gone in 2 to 12 ms. The band under 300 Hz often peaks a few ms after contact and outlasts everything else.
- **Two hits.** Many presses are two hits 6 to 8 ms apart. On spacebars the gap is 8 to 16 ms.
- **The release is a different sound.** On keys it is often softer at the onset, with more between 300 Hz and 1 kHz.
- **Variation.** From take to take the peak moves by ±0.2 to ±4 dB.
- **Space.** None.

### Matching a reference

When the user points at a recording, a product or a device ("like this keyboard"), that is a reference to measure, not a mood to describe.

1. Measure the reference: how long it is heard, how fast it falls 20 dB, and the level in each band over the first 60 ms.
2. Measure the cue the same way (`scripts/measure.mjs` gives the cue's length, loudness and brightness) and compare numbers, not adjectives.
3. If a few rounds of changing layers do not close the gap, change the model. Clicks layered by hand from tones and noise tend to stay about twice as far from a recording as two takes of that recording are from each other. Fitting `impact` bands to the measurements closes the gap.
4. Tell the user which reference each cue follows, so they can point at a different one.
5. Check the recording's license before fitting a cue to it, and say what the numbers were measured from.

## What frequencies say

Where a sound sits in the spectrum is most of its character. These are conventions of sound design, reliable enough for a first draft. The listener's ear settles it.

| Range        | Heard as                 | Feels                                                            | Things that live there                               | In ruido                                                                     |
| ------------ | ------------------------ | ---------------------------------------------------------------- | ---------------------------------------------------- | ---------------------------------------------------------------------------- |
| Under 150 Hz | Weight more than pitch   | Big, heavy, final, ominous. Missing on phones and laptops.       | Large drums, a door shutting, a footstep             | `thud`, a sine an octave under the body at `from: "strong"`. Never alone.    |
| 150–400 Hz   | Body and warmth          | Grounded, serious, calm. Alone it says "no" or "stop".           | Wood blocks, low marimba, a knuckle on a desk        | `knock(150–400)`, wood and marimba bodies. `error` lives here.               |
| 400–900 Hz   | The plain middle         | Neutral, close, honest. Neither praise nor alarm.                | Wood, plastic, a muted key, a tongue click           | Wood `tap` at 523, `select` knocks, `warning` notes.                         |
| 900–2000 Hz  | Clear pitch, presence    | Friendly, light, clean, "yes". Attention without alarm.          | Glass bars, small bells, a tapped tumbler            | Glass `tap` at 1175, `success` at 1047 and 1568, FM bells.                   |
| 2–4 kHz      | The ear's sharpest range | Urgent, alert, insistent. Piercing when held or loud.            | Alarms, ringers, metal on metal                      | Top notes of chimes (`notify` at 2637), tick transients. Short and quiet.    |
| 4–8 kHz      | Edge, not pitch          | Crisp, precise, small, clean.                                    | A fingernail or key making contact, paper, a zip     | `tick(4500)`, the contact noise in `struck` (`hardness`), the top of `air`.  |
| Over 8 kHz   | Air                      | Delicate, expensive, breathy. Inaudible to some listeners.       | Shimmer, breath                                      | Reverb `tone`, high `air`. Never carries meaning.                            |

Three consequences worth holding on to:

- **Meaning goes between 400 Hz and 3 kHz.** Every device reproduces it and every listener hears it. Layers below 200 Hz add weight on good speakers and vanish on small ones, so nothing a person needs to notice can live only down there.
- **Higher reads as smaller, lighter and more positive; lower as larger, heavier and more serious.** The built-in `success` starts more than an octave above `error`.
- **The 2–4 kHz range is for moments, not durations.** A short quiet note there gets noticed. A long or loud one is the sound people turn off.

The `bright` column of the measuring script is the spectral centre of a cue in Hz. Use it to check that "warmer" really moved the cue down and "brighter" moved it up, and to compare with the built-in doing the same job.

## What motion and intervals say

| Shape                                   | Says                                        | Built-in example                                    |
| --------------------------------------- | ------------------------------------------- | --------------------------------------------------- |
| Pitch or brightness rising              | Opening, starting, arriving, yes            | `open`: air sweeping 700 to 2600 Hz                 |
| Falling                                 | Closing, leaving, settling, no              | `close`: air sweeping 2400 to 600 Hz                |
| The same note twice                     | Look here. Unresolved.                      | `warning` in glass: 880 Hz, twice                   |
| Two events a few milliseconds apart     | A mechanism: something left and landed      | `toggle`: two ticks 12 ms apart                     |
| A fast glide into the note              | A strike, a drop, a pluck                   | `knock`: starts 1.6 times high, drops in 18 ms      |
| A slow glide                            | Cartoon, toy, game                          | Use on purpose or not at all                        |

| Interval    | Ratio | Feels                               | Use                                      |
| ----------- | ----- | ----------------------------------- | ---------------------------------------- |
| Octave      | 2     | Stable, complete, plain             | Weight layers, the top note of a success |
| Fifth       | 1.5   | Open, confident, finished           | `success`, `notify`, the `loading` drone |
| Fourth      | 1.333 | Firm, announcing                    | A second voice under a warning           |
| Major third | 1.26  | Warm, happy rising; plain "no" falling | `success` in wood, `error` in glass   |
| Minor third | 1.189 | Soft, wistful; a gentle "no" falling | `error` in wood                         |
| Whole tone  | 1.122 | Sliding, slumping when falling      | `error` in synth                         |
| Tritone     | 1.414 | Tense, wrong, unresolved            | `warning` in synth (as an FM ratio)      |
| Semitone    | 1.059 | Clashing, alarmed                   | Rarely. It reads as broken.              |

Multiply a frequency by the ratio to go up, divide to go down. `pitch` in play options and `data-ruido-pitch` are in semitones: 12 to the octave, 7 to the fifth, 4 to the major third.

## What envelopes and spectra say

**Attack** is how the sound begins. Up to 2 ms is a hard strike: precise, mechanical. 5 to 20 ms is padded: felt, a fingertip, gentle. 30 ms and more is no strike at all: breath, a swell, something bowed or blown.

**Decay** is how long it rings, and ringing is what tells materials apart. Under 50 ms is dead and dry: plastic, felt, damped wood. 100 to 300 ms is a small resonant object. 0.5 to 1.5 s is glass, bell or metal: precious and spacious, and tiring in anything that plays often.

**Partials** are what the sound is made of:

- A lone sine is soft, clean and slightly clinical. Low sines disappear on small speakers.
- Harmonic partials (whole-number ratios: a triangle, `fm` with `ratio: 1` or `2`) sound musical and synthetic, like an instrument or a device.
- Inharmonic partials (the `struck` materials, `fm` with `ratio: 1.41` or `3.5`) sound like a physical object. The further from whole numbers and the more of them, the more metallic.
- Upper partials that die before the fundamental are the signature of a real struck thing. `struck` does this with `damping`, `fm` with `indexTo`.
- Noise is touch, breath and friction. White is hiss and crispness, pink is air and paper, brown is rumble and soft impact.
- Raw square and saw waves are buzzy, retro and game-like. Put them through a low-pass filter unless that is the point.

## Materials

| Material        | Like                                | Feels                                   | How to build it                                                                                                                         |
| --------------- | ----------------------------------- | --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Glass           | A tapped tumbler, a glass bar       | Clean, light, cool, precise, premium    | `struck` with `material: "glass"` at 600–2600 Hz. Decay 0.06–0.3 for taps, 0.7–1.2 for chimes. `shimmer: 5–9`. A `tick` near 4.5 kHz.   |
| Wood            | A wood block, knuckles on a desk    | Warm, dry, humble, tactile, calm        | `material: "wood"` at 200–800 Hz, decay 0.05–0.3, `hardness: 900–1600`. `knock`, `thud`, pink or brown noise. A short, damped space.    |
| Marimba         | A soft mallet on a wooden bar       | Rounded, friendly, playful              | `material: "marimba"` at 390–1570 Hz, decay 0.2–1.1, `hardness: 900–1800`.                                                               |
| Bell            | A small bell, a chime               | Ceremonial, significant, an arrival     | `material: "bell"` at 600–1400 Hz, decay 1.4–2.5. Or `fm` with `ratio: 3.5`, index 3 falling to 0.2.                                     |
| Metal           | A struck plate, a tin               | Hard, cold, industrial, alarming        | `material: "metal"`. Keep decay under 0.3 and the level low unless a clang is wanted.                                                    |
| Plastic         | A keycap, a switch, a device button | Neutral, functional, small              | `impact` with its energy at 1–4 kHz, highs gone in 4–8 ms and a second hit 7 ms later. Or `click(1500–3000)`, `tick`. No ringing body.   |
| Paper and card  | A page, a card flicked              | Soft, quiet, editorial                  | Pink noise through a wide band-pass at 1.5–4 kHz, attack 0.003–0.01, decay 0.03–0.08. Two bursts a few ms apart. Little or no pitch.     |
| Felt            | A padded mallet, a cushion          | Gentle, private, calm                   | Attack 0.005–0.02, `hardness` at 1000 or below (0 removes the contact), sine bodies, a low-pass near 2–3 kHz.                            |
| Skin and rubber | A drum pad, a bounce                | Playful, bouncy, physical               | `knock` with a longer decay (0.06–0.12), `thud`, a `tone` gliding down.                                                                  |
| Water           | A droplet, a bubble                 | Fresh, playful, organic                 | A sine `tone` gliding up fast, for example 500 to 1400 Hz in 40 ms, decay 0.1.                                                           |
| Air             | Breath, a whoosh                    | Motion, lightness, transition           | `air(from, to)`. Rising for arrival, falling for leaving.                                                                                |
| Electronic      | A synth, a device                   | Digital, modern, precise                | `fm` with whole-number ratios, filtered saw and square, `echo`. Glides tip it towards game sounds.                                       |

`struck` builds a material from its modes: one sine per mode, each higher one dying faster, plus a burst of contact noise. The built-in mode tables are exported as `materials`, and `material` also accepts your own `[ratio, level]` pairs:

```ts
import { materials, struck } from "@anaarsonist/ruido/layers";

const bowl = [[1, 1], [2.71, 0.5], [5.2, 0.25], [8.4, 0.1]] as const;

struck({ frequency: 440, material: bowl, decay: 1.8, peak: 0.07, hardness: 1200 });
struck({ frequency: 880, material: materials.glass, decay: 0.3, peak: 0.07 });
```

## From the user's words to parameters

| They say                         | Change                                                                                                                    |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Softer, gentler                  | Attack up to 0.005–0.02. `hardness` down or 0. Drop the `tick`. Sine or triangle bodies. Lower the FM `index`.             |
| Sharper, snappier, crisper       | Shorter decay. Add a `tick` at 3–5 kHz. `hardness` up to 3000. Attack at 0.001.                                            |
| Warmer                           | Down a fifth or an octave. Wood or marimba. Pink or brown noise for white. A low-pass at 2–3 kHz. A darker, shorter room.  |
| Brighter, glassier, airier       | Up a fifth or an octave. Glass. `shimmer: 5–9`. An `air` layer. Reverb `tone` up.                                          |
| Heavier, more satisfying         | Add a `knock` at 150–300 Hz or a `thud`. Add the body an octave down, at `from: "strong"` or always.                        |
| Lighter, smaller, cuter          | Remove the low layers. Shorten the decay. Up an octave.                                                                    |
| Thin, cheap, tinny               | It lacks body. Add a `knock` under it, lengthen the body a little, lower the top by a third.                               |
| Harsh, piercing                  | Move energy out of 2–4 kHz. Lower the FM `index` or `ratio`. Lower the top note's `peak`. Add a low-pass.                   |
| Muddy, boomy                     | Shorten or remove layers under 250 Hz. Lower `thud` peaks.                                                                 |
| More metallic, more bell         | `fm` with `ratio: 1.4` or `3.5`. `material: "bell"` or `"metal"`. Longer decay.                                            |
| More natural, less digital       | `struck` instead of `tone` or `fm`. Add contact noise. Add `vary`. Remove glides and echo.                                 |
| Generated, chimey, like every app | Drop the note and the reverb from interaction cues and shorten them. See the table of habits above.                       |
| Like a real button, key or switch | `impact`, and a `release` of its own. Find a recording and measure it.                                                     |
| More digital, more techy         | `fm` with whole ratios. Filtered saw or square. A short `echo`. Tighter, exact timing.                                     |
| Gamey, cartoonish, too much      | Remove slow glides. Two notes instead of four. Shorter decay. No raw square or saw. Less reverb.                           |
| More playful                     | A quick upward glide. Wider intervals. Faster offsets between notes.                                                       |
| Longer, shorter                  | `decay` first, then offsets between notes, then `room`.                                                                    |
| More space, drier                | `room` on the cue. The theme's `space`. `space: null` for none.                                                            |
| Too loud, too quiet              | `gain` on the cue, not the layer peaks. Then measure.                                                                      |
| Too much of it, annoying         | Usually not the sound. Use `subtle`, play it in fewer places, or shorten it.                                               |

## Cues

```ts
import { defineCue, play } from "@anaarsonist/ruido";
import { knock, noise, tone } from "@anaarsonist/ruido/layers";
import { room } from "@anaarsonist/ruido/effects";

const smallRoom = room({ mix: 0.12 });

export const pop = defineCue({
  gain: 1.2,
  vary: { pitch: 0.02, level: 0.15 },
  effects: [smallRoom],
  layers: [
    tone({ frequency: 500, glideTo: 1400, glideTime: 0.04, decay: 0.1, peak: 0.08 }),
    noise({ type: "bandpass", frequency: 3000, decay: 0.006, peak: 0.12, from: "normal" }),
    knock(180, { decay: 0.03, peak: 0.1, from: "strong" }),
  ],
});

play(pop);
```

| Option        | Default     | What it does                                                                  |
| ------------- | ----------- | ----------------------------------------------------------------------------- |
| `layers`      | required    | Layers, or arrays of layers. `struck()` and `click()` return arrays.          |
| `gain`        | `1`         | Scales the whole cue. This is the loudness control.                           |
| `vary`        | none        | Random change per play, as fractions: `pitch`, `level`, `time`.               |
| `effects`     | `[]`        | Effects for this cue, in order.                                               |
| `room`        | `1`         | How much this cue sends to its theme's space.                                 |
| `retrigger`   | `"replace"` | `"replace"` fades the previous play. `"stack"` lets plays overlap.            |
| `minInterval` | `0.02`      | Seconds before the same cue can play again.                                   |
| `keys`        | none        | Per-key changes for typing (newer than 0.2.5): a tweak or a whole cue.        |
| `release`     | none        | The sound of letting go (newer than 0.2.6): a whole cue. See below.           |

- **Levels.** Layer `peak` values in the built-ins run from 0.03 for long tones to 0.6 for noise bursts a few milliseconds long. Balance the layers against each other with `peak`, then set the cue's overall level with `gain`. The output has a compressor above −12 dB and a soft clipper near full scale, so a cue pushed too hard gets squashed rather than louder.
- **Emphasis.** `from: "normal"` drops a layer at subtle. `from: "strong"` plays it only at strong. Layers with no `from` are the cue. If every layer has `from`, the cue is silent at subtle. Emphasis also scales level a little on its own (0.8, 1, 1.12).
- **Timing.** Layers start together unless they have an `offset` in seconds. Offsets of 10–35 ms make one mechanical event out of two; 70–150 ms make separate notes.
- **Variation.** Use `vary` on cues that play constantly (`pitch: 0.01–0.07`, `level: 0.08–0.2`). Pitch and force move together, so a harder hit is also brighter. Do not vary melodic cues.
- **Release.** `data-ruido-release` normally makes the up from the down: the press plays two semitones lower and the release three higher at `subtle`. A cue with `release: { layers: [...] }` plays as written on the press and plays that cue on the way up. Make it lighter than the press, leave out the low weight, and give it a different body so the pair does not read as a double click.
- **A custom name.** `play("pop")` and `data-ruido="pop"` work only when the active theme has a cue called `pop`. Either add it to a theme or pass the cue object to `play()`.

## Layers

Every layer takes these:

| Option    | Default | What it does                                                        |
| --------- | ------- | ------------------------------------------------------------------- |
| `attack`  | `0.002` | Seconds to reach the peak.                                          |
| `decay`   | `0.2`   | Seconds to fall 60 dB, or to settle at `sustain`. `0.02` for noise. |
| `peak`    | `0.2`   | Level at the end of the attack.                                     |
| `sustain` | `0`     | Fraction of the peak to hold at. `0` is percussive.                 |
| `release` | `0.15`  | Seconds to fall once released.                                      |
| `hold`    | `0.4`   | How long `play()` holds a sustained layer.                          |
| `offset`  | `0`     | Seconds after the cue starts.                                       |
| `pan`     | `0`     | −1 left to 1 right.                                                 |
| `from`    | none    | `"normal"` or `"strong"`: the lowest emphasis it plays at.          |
| `effects` | none    | A chain for this layer alone, before the cue's effects.             |

**`tone(options)`**: an oscillator. `frequency` (required), `waveform` (`sine`, `triangle`, `square`, `sawtooth`), `detune` in cents, `glideTo` and `glideTime`, `vibrato: { rate, depth, delay }` with depth in cents, `tremolo: { rate, depth, delay }` with depth from 0 to 1, and `filter: { type, frequency, q, glideTo, glideTime, track }`. Filters follow the play's pitch unless `track: false`.

**`fm(options)`**: two-operator FM. A modulator at `frequency × ratio` (default 2) bends the carrier. `index` (default 2) is the brightness; letting it fall to `indexTo` over `indexTime` is what makes a bell or pluck darken as it rings. Whole-number ratios are harmonic, ratios like 1.41 and 3.5 are metallic. Takes the same `glideTo`, `vibrato`, `tremolo` and `filter` as `tone`, plus `waveform` and `modulatorWaveform`.

**`noise(options)`**: `color` (`white`, `pink`, `brown`) through an optional filter: `type` (band-pass by default), `frequency`, `q`, `glideTo`, `glideTime`, `track`. With no `frequency` it is unfiltered. Harder plays open the filter as well as raising the level.

**`struck(options)`**: a struck object, returned as several layers.

| Option     | Default   | What it does                                                                        |
| ---------- | --------- | ----------------------------------------------------------------------------------- |
| `frequency`| required  | The fundamental.                                                                    |
| `material` | `"glass"` | `glass`, `marimba`, `bell`, `metal`, `wood`, or `[ratio, level]` pairs.             |
| `hardness` | `2500`    | Cutoff of the contact noise in Hz. About 1000 is felt, 3000 is hard, 0 removes it.  |
| `contact`  | peak × 1.2| Level of the contact noise.                                                         |
| `shimmer`  | `0`       | Adds a copy of the fundamental detuned by this many cents, so it beats like glass.  |
| `damping`  | `0.75`    | How much faster the upper modes die.                                                |
| `ceiling`  | `6000`    | Modes above this frequency are left out.                                            |

Its defaults are `decay: 0.4` and `peak: 0.1`. Quiet upper modes and the shimmer count as ornament and drop out at subtle. When several notes land close together, give only the first a contact (`hardness: 0` on the rest), or the strikes pile up.

**`impact(options)`** (ruido newer than 0.2.6): a struck object as dozens of short-lived partials, rendered once into a few takes and replayed. Use it for clicks, keys, switches and knocks, where `tone` and `struck` sound too clean.

| Option      | Default   | What it does                                                                                       |
| ----------- | --------- | -------------------------------------------------------------------------------------------------- |
| `hits`      | required  | One or more hits, each `{ at, bands }`. `at` is seconds after the layer starts.                    |
| `ceiling`   | `16000`   | Where the last band ends, in Hz.                                                                   |
| `pitch`     | `0`       | Moves every band, in semitones, and leaves the ring times alone.                                   |
| `density`   | `9`       | Partials per octave.                                                                               |
| `takes`     | `4`       | How many versions to render. Each play picks one.                                                  |
| `spread`    | `3`       | How far a partial's level moves between takes, in dB.                                              |
| `coherence` | `0.35`    | 1 starts every partial in step, a sharp crack. 0 starts them at random, a softer and noisier hit.  |
| `contact`   | `0.00025` | Seconds the hit takes to land. Longer is a softer object.                                          |
| `seed`      | `1`       | Changes which partials the object has.                                                             |

`bands` is a list of `[from, level, decay]`. A band runs from its `from` frequency to the next band's. `level` is in dB under the loudest band, and `decay` is the seconds that band takes to fall 60 dB. The bands are the envelope, so `impact` takes `peak`, `offset`, `pan`, `from` and `effects` but no `attack` or `decay`, and `peak` is the level of the loudest take. The takes are computed on the first play in each audio context.

```ts
import { impact } from "@anaarsonist/ruido/layers";

const key = impact({
  peak: 0.2,
  hits: [
    { bands: [[150, -24, 0.05], [500, -10, 0.02], [1500, 0, 0.007], [4000, -12, 0.004], [9000, -28, 0.004]] },
    { at: 0.007, bands: [[500, -20, 0.02], [1500, -12, 0.012], [4000, -18, 0.005]] },
  ],
});
```

This one has highs that die first, lows that linger and a second, smaller hit 7 ms after the first. Nobody has tuned it by ear. The `plastic` theme builds every click this way.

**Kit helpers**, each `helper(frequency, options?)`:

| Helper             | Sound                                                             |
| ------------------ | ----------------------------------------------------------------- |
| `knock(frequency)` | A sine struck sharp that drops into pitch: the body of a tap.     |
| `tick(frequency)`  | A very short band of noise: a fingernail, a detent.               |
| `click(frequency)` | A narrow ring over a wider body: a switch. Returns two layers.    |
| `air(from, to)`    | Pink noise sweeping between two frequencies: movement.            |
| `thud(frequency)`  | Low-passed brown noise: something reaching its stop.              |

`tick`, `click`, `air` and `thud` also take `q` and `color`.

**Held sounds.** A layer with `sustain` above 0 settles at that fraction of its peak. `start()` holds it until `release()`; `play()` holds it for `hold` seconds. Then it falls over `release`.

## Effects

```ts
import { echo, hall, reverb, room, saturate } from "@anaarsonist/ruido/effects";

const space = reverb({ decay: 0.9, predelay: 0.02, damping: 0.4, tone: 5000, mix: 0.12 });
const repeats = echo({ time: 0.14, feedback: 0.3, tone: 2600, mix: 0.12 });
const grit = saturate({ drive: 3, tone: 3200 });
```

| Effect       | Kind   | Options and defaults                                                                               |
| ------------ | ------ | -------------------------------------------------------------------------------------------------- |
| `reverb()`   | send   | `decay: 1.2`, `predelay: 0.01`, `damping: 0.5`, `width: 1`, `tone: 6000`, `mix: 0.25`              |
| `room()`     | send   | A `reverb` preset: about 0.3 s, faint (`mix: 0.08`). Puts a sound in a space without distance.     |
| `hall()`     | send   | A `reverb` preset: about 2.4 s, `mix: 0.22`.                                                       |
| `echo()`     | send   | `time: 0.16`, `feedback: 0.35`, `tone: 3000`, `spread: true` (ping-pong), `mix: 0.2`               |
| `saturate()` | insert | `drive: 2`, `tone: 8000`, `mix: 1`. Soft tanh drive, for grit and warmth.                          |

- **Create each effect once, at module level.** Send effects are built once per audio context and shared by every play that uses the same effect object. An effect created inside a function is a new reverb on every call.
- A list of effects runs in order. Each insert processes what came before it; each send taps the signal at its position.
- Reverb says how big and how far: more `mix` and `decay` is further away and more ceremonial. Interaction cues want almost none. Echo belongs on results, not on anything frequent. Saturation is for wrongness and grit.

## Themes

```ts
import { defineTheme, glass, setTheme } from "@anaarsonist/ruido";
import { knock, struck } from "@anaarsonist/ruido/layers";
import { hall } from "@anaarsonist/ruido/effects";

const nave = hall({ decay: 3, mix: 0.25 });

export const chapel = defineTheme({
  name: "chapel",
  extends: glass,
  space: nave,
  cues: {
    notify: {
      gain: 1.3,
      room: 2,
      retrigger: "stack",
      layers: [
        struck({ frequency: 784, material: "bell", decay: 2.5, peak: 0.08 }),
        knock(196, { decay: 0.05, peak: 0.1, from: "strong" }),
      ],
    },
  },
});

setTheme(chapel);
```

| Option    | What it does                                                               |
| --------- | -------------------------------------------------------------------------- |
| `name`    | How markup and `setTheme("name")` refer to it.                             |
| `cues`    | Cue definitions, or cues made with `defineCue()`. New names are allowed.   |
| `extends` | A theme to inherit cues, gain, room and space from.                        |
| `space`   | The shared reverb every cue rings into. `null` for none. Default `room()`. |
| `room`    | Scales how much every cue sends to the space.                              |
| `gain`    | Scales the whole theme.                                                    |

- Cues left out come from the base, so an extended theme is complete from the first line.
- A full theme needs all eleven, each matched in loudness to the built-in of the same name. That is what lets an app switch themes without the volume jumping.
- Keep a theme's cues on one set of pitches. Mixing a C major `success` with a `notify` a semitone away sounds like two products.
- Passing the theme object to `setTheme()` registers its name for `data-ruido-theme`.

## Worked examples

Each of these was measured and its `gain` set to match the built-in beside it. Nobody has tuned them by ear, so treat them as starting points.

"A softer, warmer tap." From the glass `tap`: marimba instead of glass, down to A5, a felt strike (slow attack, low `hardness`), no tick.

```ts
export const softTap = defineCue({
  vary: { pitch: 0.012, level: 0.1 },
  layers: [
    struck({ frequency: 880, material: "marimba", attack: 0.006, decay: 0.12, peak: 0.1, hardness: 900, contact: 0.03 }),
    knock(220, { decay: 0.03, peak: 0.12, from: "normal" }),
    struck({ frequency: 440, material: "marimba", attack: 0.006, decay: 0.18, peak: 0.08, hardness: 0, from: "strong" }),
  ],
});
```

"A small reward when something is added." Nearest job: `success`, but smaller. Two notes instead of three, a rising fifth, shorter ring.

```ts
export const coin = defineCue({
  gain: 1.3,
  room: 1.6,
  retrigger: "stack",
  layers: [
    struck({ frequency: 1318.5, material: "glass", decay: 0.25, peak: 0.07, hardness: 2600, contact: 0.05 }),
    struck({ frequency: 1975.5, material: "glass", decay: 0.45, peak: 0.06, offset: 0.07, hardness: 0, shimmer: 5 }),
    knock(330, { decay: 0.03, peak: 0.1, from: "strong" }),
  ],
});
```

"A page turning." Nearest job: `select`. Paper has no pitch, so two bursts of pink noise a few milliseconds apart, and a high `gain` because they are so short.

```ts
export const page = defineCue({
  gain: 2.6,
  vary: { pitch: 0.03, level: 0.12 },
  layers: [
    noise({ color: "pink", type: "bandpass", frequency: 2600, q: 0.9, attack: 0.004, decay: 0.05, peak: 0.6 }),
    noise({ color: "pink", type: "bandpass", frequency: 900, q: 1.2, attack: 0.006, decay: 0.07, peak: 0.3, offset: 0.012, from: "normal" }),
    knock(220, { decay: 0.03, peak: 0.1, from: "strong" }),
  ],
});
```

"Something being removed." Nearest job: `close`. A falling sweep and a low knock, no ring.

```ts
export const remove = defineCue({
  gain: 0.9,
  layers: [
    air(1800, 400, { attack: 0.005, decay: 0.12, peak: 0.14 }),
    knock(196, { decay: 0.05, peak: 0.2, offset: 0.02 }),
    thud(160, { decay: 0.07, peak: 0.3, offset: 0.02, from: "strong" }),
  ],
});
```

## Measuring

`scripts/measure.mjs`, in this skill's folder, renders cues through the real audio graph offline and prints what they did.

```sh
node <skill>/scripts/measure.mjs src/sounds.ts --like coin=success,page=select --emphasis all --wav /tmp/cues
```

```
theme "study"
cue   emphasis  heard  tail   peak   loud   vs built-in        bright  <200Hz  gain
coin  subtle    0.32s  0.41s  -19.1  -25.0  +0.4 dB (success)  1740Hz  0%      1.3
coin  normal    0.30s  0.43s  -13.0  -20.3  +0.0 dB (success)  1870Hz  0%      1.3
coin  strong    0.30s  0.44s  -9.8   -19.3  -0.3 dB (success)  1784Hz  0%      1.3
page  normal    0.10s  0.12s  -23.0  -36.6  -12.4 dB (select)  1949Hz  1%      1 → try 4.18
```

- **The module** is any JS or TS file that exports themes or cues. It must import cleanly outside the app, which is why sounds live in their own file. In a theme, only cues that differ from the built-ins are listed; `--all` lists every one.
- **Running it.** It needs `node-web-audio-api`, a Web Audio implementation for Node 22 or later, and stops with the install command if it is missing. Add it as a dev dependency. To leave the project's dependencies alone, install it in any scratch folder and run the script from there with an absolute path to the module. Use the project's TypeScript runner if plain `node` cannot load the file: `npx tsx` or `bun` in place of `node`.
- **`vs built-in`** compares the loudest 50 ms with the built-in cue of the same name in `--ref` (glass by default). For a new name, say which job it is nearest to with `--like name=cue`. Within about 1 dB is matched.
- **`gain … → try`** is the `gain` that would close the gap. Set it and run again; the output compressor makes the first guess slightly off, and two rounds are usually enough.
- **`heard`** is how long the cue stays within 30 dB of its loudest moment. **`tail`** is when it falls below −60 dB, reverb included. Compare with the targets in `references/cues.md`.
- **`bright`** is the spectral centre. **`<200Hz`** is the share of energy small speakers will not play.
- **`--emphasis all`** shows all three levels. Subtle should be 2 to 7 dB under normal and never silent; strong 1 to 4 dB over.
- **`--wav dir`** writes one WAV file per row. On macOS, `afplay file.wav` plays one. Give the user the folder.
- **`--json`** prints the same numbers for scripting. With no module, the script prints all three built-in themes.
- Warnings start with `!`: a peak into the clipper, energy only in the low end, a cue that is silent at subtle.

In a browser the same data is available from `renderToBuffer(cue, { theme, emphasis })`, which returns an `AudioBuffer` and needs no user gesture.

## Writing a new layer or effect

The built-in layers and effects use the public API. A layer type is a function returning `defineLayer(kind, options, defaults, render)`; `buildChain()` supplies the envelope, filter, tremolo and pan, and `voice()` stops the sources at the right time.

```ts
import { buildChain, defineLayer, type LayerBase } from "@anaarsonist/ruido";

export interface PulseOptions extends LayerBase {
  frequency: number;
  width?: number;
}

export function pulse(options: PulseOptions) {
  return defineLayer("pulse", options, { decay: 0.2 }, (rc, env) => {
    const chain = buildChain(rc, options, env);
    const a = rc.context.createOscillator();
    const b = rc.context.createOscillator();
    const invert = rc.context.createGain();
    a.type = b.type = "sawtooth";
    a.frequency.value = b.frequency.value = options.frequency * rc.pitch;
    b.detune.value = 1200 * (options.width ?? 0.5);
    invert.gain.value = -1;
    a.connect(chain.input);
    b.connect(invert).connect(chain.input);
    a.start(rc.time);
    b.start(rc.time);
    return chain.voice([a, b]);
  });
}
```

The render context `rc` has `context` (an `AudioContext`, or an `OfflineAudioContext` when rendering), `destination`, `time` (offset included), `pitch` (multiply frequencies by it), `force` (scale levels and brightness by it), `stretch` (multiply times by it), `held`, `random()` and `noise(color)`. Honour `pitch`, `force` and `stretch`, or the layer will ignore play options and variation.

An effect is `defineEffect({ kind, mode, mix, tail, build })`, where `build(context)` returns an `input` and an `output` node. `mode: "send"` is built once per context and shared, and suits anything with a tail. `mode: "insert"` is built per play and runs in series. `tail` is how many seconds it rings after its input stops, so offline rendering and idle suspension wait for it.

```ts
import { defineEffect } from "@anaarsonist/ruido";

export function tremble({ rate = 7, depth = 0.6 } = {}) {
  return defineEffect({
    kind: "tremble",
    mode: "insert",
    build(context) {
      const gain = context.createGain();
      const lfo = context.createOscillator();
      const amount = context.createGain();
      gain.gain.value = 1 - depth / 2;
      amount.gain.value = depth / 2;
      lfo.frequency.value = rate;
      lfo.connect(amount).connect(gain.gain);
      lfo.start();
      return { input: gain, output: gain };
    },
  });
}
```
