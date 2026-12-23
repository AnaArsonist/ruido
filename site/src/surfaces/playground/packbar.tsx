"use client";

import { TextMorph } from "torph/react";
import { AnimatePresence, useAnimate, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { FX_HINTS } from "./fx";
import { SPACE_DEFAULTS, SPACE_KINDS, type Pack, type SpaceSlot } from "./model";
import { HelpTip, MenuItem, Popover, Trigger, useQueued } from "./popover";
import styles from "./styles.module.css";

const SHAKE = [0, -5, 5, -4, 3, -1, 0];
const NONE = "none";
const INHERIT = "inherit";
const SPACE_ITEMS = [INHERIT, NONE, ...SPACE_KINDS] as const;
type SpaceChoice = (typeof SPACE_ITEMS)[number];

interface PackBarProps {
  pack: Pack;
  inherited: { kind: string; mix: number } | null;
  canUndo: boolean;
  canRedo: boolean;
  onName: (name: string) => void;
  onSpace: (space: SpaceSlot | null | undefined) => void;
  onTrySpace: (space: SpaceSlot | null | undefined) => void;
  onUndo: () => void;
  onRedo: () => void;
  onStartOver: () => void;
  problem: { text: string } | null;
  onPaste: () => void;
  onFile: (file: File) => void;
}

const mixText = (mix: number) => (Math.round(mix * 100) / 100).toFixed(2).replace(/^0/, "");

export function PackBar({ pack, inherited, canUndo, canRedo, onName, onSpace, onTrySpace, onUndo, onRedo, onStartOver, problem, onPaste, onFile }: PackBarProps) {
  const [open, setOpen] = useState(false);
  const spaceTrigger = useRef<HTMLButtonElement>(null);
  const [importing, setImporting] = useState(false);
  const importTrigger = useRef<HTMLButtonElement>(null);
  const [importLabel, animate] = useAnimate<HTMLSpanElement>();
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!problem || reduced) return;
    const shake = animate(importLabel.current, { x: SHAKE }, { duration: 0.4, ease: "easeInOut" });
    return () => shake.complete();
  }, [problem, reduced, animate, importLabel]);

  const picker = useRef<HTMLInputElement>(null);
  const space = pack.space;
  const choice: SpaceChoice = space === undefined ? INHERIT : space === null ? NONE : space.kind;
  const effective = space === undefined ? inherited : space;

  const slotFor = (item: SpaceChoice): SpaceSlot | null | undefined =>
    item === INHERIT ? undefined : item === NONE ? null : space && space.kind === item ? space : { ...SPACE_DEFAULTS[item] };
  const { queue, cancel } = useQueued((item: SpaceChoice) => onTrySpace(slotFor(item)), 160);

  const close = (refocus: boolean) => {
    setOpen(false);
    if (refocus) spaceTrigger.current?.focus();
  };

  const closeImport = (refocus: boolean) => {
    setImporting(false);
    if (refocus) importTrigger.current?.focus();
  };

  return (
    <div className={styles.packBar}>
      <div className={styles.packSettings}>
        <span className={styles.packNameField}>
          <input
            className={styles.packName}
            value={pack.name}
            spellCheck={false}
            autoComplete="off"
            maxLength={40}
            aria-label="Pack name"
            onChange={(event) => onName(event.target.value)}
          />
        </span>
        <div className={styles.menuSlot}>
          <Trigger
            ref={spaceTrigger}
            open={open}
            label={`Space: ${effective ? `${effective.kind} ${mixText(effective.mix)}` : NONE}${space === undefined ? ", inherited" : ""}`}
            onClick={() => setOpen(!open)}
          >
            <span className={styles.triggerKey}>space</span>
            {effective ? (
              <>
                {effective.kind}
                <TextMorph as="span" className={styles.triggerValue} respectReducedMotion>{mixText(effective.mix)}</TextMorph>
              </>
            ) : (
              NONE
            )}
          </Trigger>
          <AnimatePresence>
            {open ? (
              <Popover
                label="Space"
                anchor={spaceTrigger}
                onClose={(refocus) => {
                  cancel();
                  close(refocus);
                }}
                onNavigate={(element) => {
                  if (element.dataset.value) queue(element.dataset.value as SpaceChoice);
                }}
                onPointerLeave={cancel}
              >
                {SPACE_ITEMS.map((item) => (
                  <MenuItem
                    key={item}
                    value={item}
                    checked={choice === item}
                    onHover={() => queue(item)}
                    hint={item === INHERIT ? (inherited ? `${inherited.kind} ${mixText(inherited.mix)}` : "none") : item === NONE ? "Cues play dry" : FX_HINTS[item]}
                    onSelect={() => {
                      cancel();
                      if (item === INHERIT) onSpace(undefined);
                      else if (item === NONE) onSpace(null);
                      else if (!space || space.kind !== item) onSpace({ ...SPACE_DEFAULTS[item] });
                      close(true);
                    }}
                  >
                    {item === INHERIT ? "default" : item}
                  </MenuItem>
                ))}
              </Popover>
            ) : null}
          </AnimatePresence>
        </div>
      </div>
      <div className={styles.history}>
        <button type="button" className={styles.textButton} onClick={onUndo} disabled={!canUndo} aria-keyshortcuts="Meta+Z">
          Undo
        </button>
        <button type="button" className={styles.textButton} onClick={onRedo} disabled={!canRedo} aria-keyshortcuts="Meta+Shift+Z">
          Redo
        </button>
        <div className={styles.menuSlot}>
          <button
            ref={importTrigger}
            type="button"
            className={styles.textButton}
            aria-haspopup="menu"
            aria-expanded={importing}
            data-problem={problem ? true : undefined}
            onClick={() => setImporting(!importing)}
          >
            <span ref={importLabel} className={styles.importLabel}>
              <TextMorph as="span" respectReducedMotion>{problem?.text ?? "Import"}</TextMorph>
            </span>
          </button>
          <span className={styles.announce} role="status">
            {problem?.text}
          </span>
          <AnimatePresence>
            {importing ? (
              <Popover label="Import" anchor={importTrigger} className={styles.importMenu} plain onClose={closeImport}>
                <MenuItem
                  onSelect={() => {
                    closeImport(true);
                    onPaste();
                  }}
                >
                  Paste
                </MenuItem>
                <MenuItem
                  onSelect={() => {
                    closeImport(true);
                    picker.current?.click();
                  }}
                >
                  Select file
                </MenuItem>
              </Popover>
            ) : null}
          </AnimatePresence>
        </div>
        <input
          ref={picker}
          type="file"
          accept=".ts,.tsx,.mts,.js,.mjs,.jsx"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) onFile(file);
          }}
        />
        <button type="button" className={styles.textButton} onClick={onStartOver}>
          Start over
        </button>
        <HelpTip label="How the editor works" className={styles.help} tipClassName={styles.helpPopover} align="end">
          <ul className={styles.tips}>
            <li>
              Drag a clip to move it, up or down to change its level, its edges to trim. <kbd>⌥</kbd> drags off the grid.
            </li>
            <li>
              Right-click a layer or the output row to add an effect. Drag an effect sideways to set it, up or down to move it. <kbd>⌥</kbd> copies it.
            </li>
            <li>
              <kbd>E</kbd> adds an effect to the selected row, <kbd>Esc</kbd> steps back out.
            </li>
            <li>
              Import a pack by pasting its code or selecting its file, or drop the file anywhere on the page.
            </li>
            <li>
              <kbd>Space</kbd> plays, <kbd>⌘</kbd> <kbd>Z</kbd> undoes, <kbd>⌘</kbd> <kbd>D</kbd> duplicates. Double-click to hear a row alone.
            </li>
          </ul>
        </HelpTip>
      </div>
    </div>
  );
}
