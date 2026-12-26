import type { cues } from "@anaarsonist/ruido";

export type CueId = (typeof cues)[number];

export const JOBS: Record<CueId, string> = {
  tap: "Buttons and links",
  type: "Keystrokes in a field",
  select: "Options, tabs, lists",
  toggle: "Switches and checkboxes",
  open: "Menus, drawers, dialogs",
  close: "Dismissing and closing",
  success: "Confirmed completion",
  warning: "Done, but needs a look",
  error: "Failure or refusal",
  notify: "Something arrived",
  loading: "Hold to play, sustained while busy",
};
