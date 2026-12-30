# The eleven cues

Every theme carries the same eleven cues. Each one names an interface job, so code written against `success` keeps working whatever the material. This file says, for each cue, what the job is, where it belongs in an app, how the three built-in themes build it, and what to keep when you build your own.

Contents:

- [What all eleven share](#what-all-eleven-share)
- [Measured targets](#measured-targets)
- Interaction cues: [tap](#tap), [type](#type), [select](#select), [toggle](#toggle), [open](#open), [close](#close)
- Result cues: [success](#success), [warning](#warning), [error](#error), [notify](#notify)
- Held cue: [loading](#loading)

## What all eleven share

**Three parts.** Nearly every cue is some mix of a *transient* (a few milliseconds of filtered noise that says something touched something), a *body* (the pitched or resonant part that carries the material and the meaning) and *weight* (a low layer that makes it feel solid on good speakers). Interaction cues are mostly transient and body. Result cues are mostly body, arranged as two or three notes.

**Emphasis is an arrangement.** A layer with no `from` always plays and is the cue's identity. `from: "normal"` layers are ornament: the tick, the shimmer, the second note. `from: "strong"` layers are weight: the octave below, a knock, a thud, an extra top note. A cue must still be recognisable at `subtle`, so the identity layers cannot have `from`.

**The more often it plays, the less of it there is.** `type` plays hundreds of times a minute and is 60 ms of noise. `notify` plays a few times an hour and rings for a second. Length, level, pitch content and reverb all follow how often the cue is heard.

**A family, not eleven sounds.** Within one theme the cues share a material, a set of pitches and a space. In `glass` every note is from one scale (C, D, E, G, A) and every body is a glass bar, except `error`, which drops to marimba on purpose.

| Note | Hz     | Note | Hz     | Note | Hz      | Note | Hz      |
| ---- | ------ | ---- | ------ | ---- | ------- | ---- | ------- |
| G3   | 196.00 | C5   | 523.25 | C6   | 1046.50 | C7   | 2093.00 |
| A3   | 220.00 | D5   | 587.33 | D6   | 1174.66 | D7   | 2349.32 |
| C4   | 261.63 | E5   | 659.25 | E6   | 1318.51 | E7   | 2637.02 |
| E4   | 329.63 | G5   | 783.99 | G6   | 1567.98 |      |         |
| G4   | 392.00 | A5   | 880.00 | A6   | 1760.00 |      |         |
| A4   | 440.00 | B5   | 987.77 | B6   | 1975.53 |      |         |

## Measured targets

Measured from the built-in themes at normal emphasis with `scripts/measure.mjs`. `heard` is how long the cue stays within 30 dB of its loudest moment. `loud` is the loudest 50 ms in dB RMS, which is the number the built-in themes agree on to within about a decibel. The script prints the live values for the installed version, so treat this table as orientation.

| Cue       | heard        | loud  | Brightness (spectral centre)      | Plays                      |
| --------- | ------------ | ----- | --------------------------------- | -------------------------- |
| `tap`     | 0.07–0.19 s  | −24   | 500 Hz wood, 1000–1250 Hz others  | constantly                 |
| `type`    | 0.06–0.21 s  | −28   | 400–2500 Hz                       | hundreds of times a minute |
| `select`  | 0.07–0.20 s  | −24   | 700–1400 Hz                       | constantly                 |
| `toggle`  | 0.06–0.20 s  | −24   | 450–1100 Hz                       | often                      |
| `open`    | 0.23–0.36 s  | −25   | 600–1500 Hz                       | often                      |
| `close`   | 0.13–0.22 s  | −25   | 400–1500 Hz                       | often                      |
| `success` | 0.39–0.59 s  | −20   | 650–4500 Hz                       | a few times a session      |
| `warning` | 0.28–0.39 s  | −20   | 500–1000 Hz                       | rarely                     |
| `error`   | 0.26–0.31 s  | −21   | 200–360 Hz                        | rarely                     |
| `notify`  | 0.57–0.65 s  | −20   | 1300–3000 Hz                      | unprompted                 |
| `loading` | holds        | −24   | 230–360 Hz                        | for seconds at a time      |

Interaction cues sit together around −24, results about 4 dB above them, typing 4 dB below. `subtle` lands 2 to 7 dB under normal and `strong` 1 to 4 dB over.

---

## tap

**Job.** Confirms a deliberate press. The most common cue and the one that sets the character of a theme.

**In an app.** The default for anything clicked: `<button data-ruido>`. Use `subtle` for secondary, icon and navigation buttons, normal for the main action of a view. Do not use `tap` for the result of the press. On buttons add `data-ruido-release`, which plays it a little lower on press and lighter and higher on release.

**Built-in recipes.**

- `glass`: a 4.5 kHz `tick`, a glass bar at D6 (1175 Hz, decay 0.18, `shimmer: 9`) and a `knock` at 300 Hz. Strong adds the bar an octave down (D5) and a knock at 150 Hz.
- `wood`: a wood block at C5 (523 Hz, decay 0.09, `hardness: 1600`) and a knock at 240 Hz. Strong adds the block at C4.
- `synth`: an FM pluck at 880 Hz (`ratio: 2`, index 2.5 falling to 0.1 in 40 ms, decay 0.09) and a 5 kHz tick. Strong adds an FM voice at 440 Hz.

**Build your own.** One struck event, never two notes. The body always plays; put the tick and knock on `from: "normal"` and the octave below on `from: "strong"`. Keep the body's decay under 0.2 s. Give it `vary: { pitch: 0.01, level: 0.1 }` or close, so repeated presses do not sound stamped out. `data-ruido-release` gets a down and an up from one `tap` by shifting pitch and emphasis. To design the up yourself, put it on the cue as `release` (ruido newer than 0.2.6) and `data-ruido-release` plays it in place of the shift. Keep the material the same, give the down the knock and the weight, and make the up lighter and quieter.

## type

**Job.** One keystroke. The most frequent sound an app can make, so the shortest, quietest and least pitched.

**In an app.** `data-ruido` on a text input, textarea or contenteditable infers it. The binding shapes it by key: Space a little lower, Backspace lower still, Enter at strong emphasis. Shortcuts, arrows, held keys and password fields are silent. Keep it to the one or two short fields that define the product.

**Built-in recipes.**

- `glass`: three band-passed white noise bursts at 3900, 1550 and 310 Hz, 5 to 26 ms long. Strong adds a fourth at 140 Hz.
- `wood`: a 2400 Hz burst, a pink noise burst at 700 Hz, a `knock` at 190 Hz. Strong adds a `thud` at 160 Hz.
- `synth`: a 22 ms FM blip at 900 Hz, a sine dropping 260 to 170 Hz, a wisp of 4.2 kHz noise.

**Build your own.** Two to four bursts under 40 ms each, no ringing body and no melody. Set `minInterval: 0.035` so fast typing thins out instead of piling up, and vary more than any other cue (`pitch: 0.05–0.08`, `level: 0.2`) so a run of keys sounds like a hand, not a machine. Bursts this short carry little energy, so expect a `gain` of 2 or more to reach the target.

## select

**Job.** Choosing one of several: a tab, a menu item, a segment, a radio button, an option in a list. Movement, not commitment, so smaller and drier than `tap`.

**In an app.** The default for `change` on selects, checkboxes, radios and ranges. Tabs and menu items are usually buttons, which default to `tap`, so write `data-ruido="select"`. It is also the default for `hover` and `focus` triggers, which should stay rare.

**Built-in recipes.**

- `glass`: a 2.8 kHz `tick`, a `knock` at 415 Hz, a trace of glass at 1661 Hz with a 60 ms decay. Strong adds a knock at 208 Hz.
- `wood`: a wood block at G5 (784 Hz) with a 50 ms decay and a 1.9 kHz tick. Strong adds a knock at 196 Hz.
- `synth`: an FM blip at 1320 Hz, 45 ms. Strong adds one at 660 Hz.

**Build your own.** Shorter than `tap` and set at a different pitch, so the two can be told apart in a toolbar that has both. Small variation (`pitch: 0.01`, `level: 0.08`). It takes `pitch` offsets well: a list whose options step up a semitone or two each.

## toggle

**Job.** One thing flipping between two states: a switch, a checkbox, a like, a pin. It should sound mechanical, like a switch that leaves one position and lands in the other.

**In an app.** Checkboxes default to `select`, so write `data-ruido="toggle"`. The same goes for a custom `<button role="switch">`. To tell on from off, shift the pitch with state. ruido reads the attribute before the state changes, so `data-ruido-pitch={on ? "-2" : "2"}` plays a little higher as it turns on and lower as it turns off. From a handler it is `play("toggle", { pitch: next ? 2 : -2 })`.

**Built-in recipes.**

- `glass`: a 1.83 kHz `tick` with a `knock` at 330 Hz, then a second tick at 3.15 kHz 12 ms later. Strong adds a knock at 165 Hz.
- `wood`: a knock at 280 Hz with a 1.4 kHz tick, then a higher knock at 420 Hz 35 ms later. Strong adds a `thud` at 140 Hz.
- `synth`: a filtered square gliding 600 to 900 Hz in 40 ms, then an FM blip at 1200 Hz 30 ms later. Strong adds a 150 Hz sine.

**Build your own.** Two events 10 to 35 ms apart are what make it a switch rather than a tap. Keep it almost unpitched. A second event higher than the first reads as "on" or "up". The built-ins do not vary it, because a switch always sounds the same.

## open

**Job.** Something appears: a dialog, drawer, menu or popover. The sound rises.

**In an app.** On the trigger (`data-ruido="open"`) or, better, in the state callback when the thing can open in more than one way. `subtle` for small popovers and menus. Always pair it with `close`.

**Built-in recipes.**

- `glass`: `air(700, 2600)`, a sweep of pink noise rising over 0.2 s, with a glass bar at E6 (1318 Hz) landing 50 ms in. `room: 1.4`. Strong adds the bar at E5.
- `wood`: a brown-noise sweep from 400 to 1600 Hz and a marimba bar at D5 (587 Hz) 60 ms in. Strong adds A5 at 120 ms.
- `synth`: a saw gliding 330 to 990 Hz through a low-pass filter that opens from 600 to 4000 Hz, then an FM note at E6 120 ms in, with echo.

**Build your own.** Movement first, then a note that arrives: the sweep is the thing sliding in, the note is it landing. Rise in pitch or brightness. Send a little more to the room than interaction cues do (`room: 1.4`).

## close

**Job.** Something leaves. The mirror of `open`: falling, shorter, drier, ending on a small stop.

**In an app.** With `open`, from the same place. For a trigger that does both, `data-ruido={open ? "close" : "open"}` names what the click is about to do. A Close button can carry `data-ruido="close"` even though it unmounts on its own click. If the thing also closes by Escape or a click outside, play from the state callback instead and leave both unmarked.

**Built-in recipes.**

- `glass`: `air(2400, 600)` falling, a glass bar at D5 (587 Hz, decay 0.16) 30 ms in. Strong adds a `thud` at 220 Hz.
- `wood`: brown air from 1500 down to 350 Hz, a marimba bar at G4 (392 Hz). Strong adds a thud at 180 Hz.
- `synth`: a saw gliding 990 down to 330 Hz through a closing filter. Strong adds a low FM note at 220 Hz.

**Build your own.** Use the same material as `open` with everything reversed: the sweep falls, the note is lower than `open`'s, and the whole cue is about half as long. Default room. A soft thud at strong gives it a stop to hit.

## success

**Job.** It worked. The one cue meant to feel good.

**In an app.** Play it from the code that learned the result, never on the click that started the work. `subtle` for the routine (saved, copied, synced), normal for a completed task, `strong` for a milestone (published, paid, signed up). When a control's result is instant, the element can carry it: `data-ruido="success" data-ruido-emphasis="subtle"`.

**Built-in recipes.**

- `glass`: glass bars C6 then G6 75 ms later, a rising fifth, ringing 0.7 to 0.8 s. Strong adds C7 at 150 ms and a soft sine at C5 underneath. `room: 2`.
- `wood`: marimba C5, E5, G5 at 70 ms steps, a rising major chord (G5 joins at normal). Strong adds C6.
- `synth`: FM bells (`ratio: 3.5`) at C6, G6 and C7 80 ms apart, with echo. Strong adds a triangle at C5 with slow vibrato.

**Build your own.** Two to four notes of a consonant chord, rising, 70 to 80 ms apart, each ringing 0.6 to 1 s. A fifth, a major third or an octave; avoid anything that needs resolving. The first two notes are the identity and always play. Set `retrigger: "stack"` so two successes in a row overlap instead of cutting each other off, send more to the room (`room: 1.4–2`), and do not vary it: a melody that drifts in pitch sounds broken.

## warning

**Job.** Attention is needed before going on. Not a failure: unresolved.

**In an app.** Partial failures, a retry in progress, a limit being approached, a destructive action asking for confirmation, validation that blocks a step.

**Built-in recipes.**

- `glass`: the same glass bar twice, A5 (880 Hz), 140 ms apart (the repeat joins at normal). Strong adds E5 under the second.
- `wood`: marimba A4 (440 Hz) with E5 above it at normal, one hit. Strong adds A3.
- `synth`: an FM voice at 740 Hz with `ratio: 1.41`, a tritone built into its timbre, twice, 150 ms apart, with echo. Strong adds a low triangle.

**Build your own.** The same note twice says "look here" without saying yes or no. Stay in the middle register (440 to 900 Hz): higher starts to sound like `notify`, lower like `error`. No rising contour, no falling one. Shorter ring than `success` (decay around 0.5 s).

## error

**Job.** It failed, or was refused. Low, falling, short and dull.

**In an app.** In the `catch`, or wherever the refusal is known. People hear it when they are already annoyed, so it must not be harsh, loud or long, and it should never be the only sign of the failure.

**Built-in recipes.**

- `glass`: two marimba bars, G4 (392 Hz) then D♯4 (311 Hz) 90 ms later, a falling third, with a `thud`. Strong adds D♯3. It leaves the glass material on purpose: dull where the rest of the theme rings.
- `wood`: wood blocks at A♯3 (233 Hz) then G3 (196 Hz) 100 ms later, with thuds.
- `synth`: filtered squares sliding down, 196 to 175 Hz then 147 to 131 Hz, through `saturate`. Strong adds a 73 Hz sine.

**Build your own.** Two notes falling by a third, between 150 and 400 Hz, with a short decay (0.2 to 0.4 s) and the theme's dullest material. Default room, so it does not linger. Because it is low, check the `<200Hz` column when measuring: without contact noise or upper modes above 250 Hz, phones will not play it at all.

## notify

**Job.** Something arrived that the user did not just ask for: a message, a finished export, a reminder. It has to be noticed by someone looking elsewhere.

**In an app.** Only for unprompted events. A toast that reports the result of something the user just did is `success` or `error`. When several things arrive together, play it once.

**Built-in recipes.**

- `glass`: a glass bar at A6 (1760 Hz), decay 1.1 s, with E7 a fifth above joining 90 ms later at normal. Strong adds A5 below. `room: 2.4`.
- `wood`: marimba C6, with G6 110 ms later at normal. Strong adds C5.
- `synth`: FM bells with `ratio: 1.4` at A6 and E7, with echo. Strong adds a softer FM note at A5.

**Build your own.** The highest and longest-ringing cue in the theme, with the most room, and a gentle strike (`hardness` low or 0 on the upper note). One note, or two a fifth apart. High and ringing gets noticed; loud does not need to. `retrigger: "stack"`.

## loading

**Job.** Work is happening and the user is waiting on it. The only cue that sustains.

**In an app.** `start("loading")` when the work begins, `release()` in `finally`. `play("loading")` holds for the layers' `hold` time (1.2 s in the built-ins) and lets go. Use it for waits someone is watching that last longer than about a second: an upload, an export, a build. Not for background fetches or every spinner.

**Built-in recipes.**

- `glass`: sines at A3 (220 Hz) and E4 (330 Hz), a fifth, fading in over 0.3 to 0.4 s, sustaining at 0.6 to 0.7 of peak, each with slow tremolo (2.4 and 3.2 Hz) so the pair breathes. A trace of band-passed pink noise at normal. Strong adds A2.
- `wood`: triangles at G3 and D4 through low-pass filters, brown noise underneath.
- `synth`: two saws at 220 Hz detuned 9 cents through a 700 Hz low-pass with very slow vibrato, and a triangle at 330 Hz with tremolo.

**Build your own.** Every main layer needs `sustain` above 0, or the cue will not hold under `start()`. Slow attack (0.3 to 0.6 s), slow release (0.5 to 0.8 s), a consonant pair of low tones, slow modulation at different rates on each so it never repeats exactly. It must be easy to ignore for ten seconds: no melody, no bright partials, a level at or under the interaction cues. Set `minInterval: 0`.
