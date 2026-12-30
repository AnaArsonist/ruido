"use client";

import { AnimatePresence, motion, useIsPresent, useReducedMotion } from "motion/react";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type Ref,
} from "react";
import { play, type Emphasis, type Theme } from "@anaarsonist/ruido";
import { TextMorph } from "torph/react";
import { formatRendered, Waveform, type Rendered } from "@/components/sound/waveform";
import { JOBS } from "@/content/cues";
import { useDebounced } from "./history";
import {
  buildCue,
  cleanCueName,
  cueNameProblem,
  TEMPLATE_NAMES,
  type PackCue,
} from "./model";
import { MenuItem, Popover, TemplateMenu, Trigger } from "./popover";
import styles from "./styles.module.css";

const PRESS = { type: "spring", stiffness: 500, damping: 30 } as const;
const DISARM_MS = 3000;
const SWAP = { type: "spring", stiffness: 520, damping: 40 } as const;
const SETTLE = { type: "spring", stiffness: 420, damping: 36 } as const;
const GONE = { opacity: 0, scale: 0.85, filter: "blur(4px)" };
const HERE = { opacity: 1, scale: 1, filter: "blur(0px)" };
const ICON = 24;
const PILL_PADDING = 9;

function useConfirmWidth() {
  const ruler = useRef<HTMLSpanElement>(null);
  const [width, setWidth] = useState(72);
  useLayoutEffect(() => {
    const element = ruler.current;
    if (!element) return;
    const observer = new ResizeObserver(() =>
      setWidth(Math.ceil(element.offsetWidth) + PILL_PADDING * 2),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ruler, width] as const;
}

function describe(cue: PackCue): string {
  const job = (JOBS as Record<string, string>)[cue.name];
  if (cue.clips.length === 0) return "Empty, add a part";
  return (
    job ?? `${cue.clips.length} ${cue.clips.length === 1 ? "layer" : "layers"}`
  );
}

export type Preview = Rendered | Error | null;

interface CardProps {
  cue: PackCue;
  theme: Theme;
  emphasis: Emphasis;
  active: boolean;
  onPreview: (preview: Preview) => void;
  removable: boolean;
  others: string[];
  onSelect: () => void;
  onRemove: () => void;
  onRename: (name: string) => void;
  onDuplicate: () => void;
  ref?: Ref<HTMLDivElement>;
}

interface NameFieldProps {
  name: string;
  others: string[];
  onProblem: (problem: string | null) => void;
  onDone: (name: string | null) => void;
}

function NameField({ name, others, onProblem, onDone }: NameFieldProps) {
  const [draft, setDraft] = useState(name);
  const problem = draft === name ? null : cueNameProblem(draft, others);
  const finished = useRef(false);
  const finish = (next: string | null) => {
    if (finished.current) return;
    finished.current = true;
    onDone(next);
  };

  return (
    <input
      className={styles.cardName}
      value={draft}
      aria-label={`Rename ${name}`}
      aria-invalid={problem ? true : undefined}
      spellCheck={false}
      autoComplete="off"
      maxLength={32}
      autoFocus
      onFocus={(event) => {
        const end = event.currentTarget.value.length;
        event.currentTarget.setSelectionRange(end, end);
      }}
      onChange={(event) => {
        const next = cleanCueName(event.target.value);
        setDraft(next);
        onProblem(next === name ? null : cueNameProblem(next, others));
      }}
      onBlur={() => finish(problem || draft === name ? null : draft)}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          if (!problem) finish(draft === name ? null : draft);
        } else if (event.key === "Escape") {
          event.preventDefault();
          finish(null);
        }
      }}
    />
  );
}

const NO_ANCHOR = { current: null };

const onTitle = (event: MouseEvent) =>
  (event.target as HTMLElement).closest("[data-title]") !== null;

function Card({
  cue,
  theme,
  emphasis,
  active,
  onPreview,
  removable,
  others,
  onSelect,
  onRemove,
  onRename,
  onDuplicate,
  ref,
}: CardProps) {
  const settled = useDebounced(cue, active ? 90 : 200);
  const built = useMemo(() => buildCue(settled), [settled]);
  const [armed, setArmed] = useState(false);
  const reduced = useReducedMotion();
  const [ruler, confirmWidth] = useConfirmWidth();
  const [preview, setPreview] = useState<Preview>(null);
  const present = useIsPresent();
  const [focused, setFocused] = useState(false);
  const [playing, setPlaying] = useState(0);
  const [editing, setEditing] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const card = useRef<HTMLButtonElement>(null);
  const closeMenu = (refocus: boolean) => {
    setMenu(null);
    if (refocus) card.current?.focus();
  };

  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(false), DISARM_MS);
    return () => clearTimeout(timer);
  }, [armed]);

  useLayoutEffect(() => {
    if (active && present && preview) onPreview(preview);
  }, [active, present, preview, onPreview]);

  const caption = editing
    ? (problem ?? "Enter to rename")
    : focused && preview && !(preview instanceof Error) && cue.clips.length
      ? formatRendered(preview)
      : describe(cue);

  return (
    <motion.div
      ref={ref}
      layout
      className={styles.cardSlot}
      data-armed={armed || undefined}
      data-editing={editing || undefined}
      data-menu={menu ? true : undefined}
      data-problem={editing && problem ? true : undefined}
      initial={reduced ? false : GONE}
      animate={HERE}
      exit={reduced ? { opacity: 0, transition: { duration: 0 } } : GONE}
      whileHover={editing ? undefined : { scale: 1.02, transition: PRESS }}
      whileTap={editing ? undefined : { scale: 0.97, transition: PRESS }}
      transition={reduced ? { duration: 0 } : SETTLE}
      onPointerLeave={() => setArmed(false)}
      onContextMenu={(event) => {
        if (editing) return;
        event.preventDefault();
        const box = event.currentTarget.getBoundingClientRect();
        const keyboard = event.clientX === 0 && event.clientY === 0;
        setArmed(false);
        setMenu({ x: keyboard ? 12 : event.clientX - box.left, y: keyboard ? box.height / 2 : event.clientY - box.top });
      }}
    >
      <motion.button
        ref={card}
        type="button"
        className={styles.card}
        aria-label={`${cue.name}: ${describe(cue)}`}
        aria-current={active || undefined}
        onHoverStart={() => setFocused(true)}
        onHoverEnd={() => setFocused(false)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onClick={(event) => {
          if (event.detail === 2 && onTitle(event)) {
            setProblem(null);
            setEditing(true);
            return;
          }
          onSelect();
          if (built.layers.length === 0) return;
          play(built, { theme, emphasis });
          setPlaying((count) => count + 1);
        }}
      >
        <span className={styles.cardTitle} data-title="">
          {cue.name}
        </span>
        <Waveform
          cue={built}
          theme={theme}
          emphasis={emphasis}
          height={32}
          pitch={6}
          weight={0.42}
          playing={playing}
          className={styles.cardWave}
          onRender={setPreview}
          onError={(error) => setPreview(error instanceof Error ? error : new Error(String(error)))}
        />
        <TextMorph className={styles.cardJob}>{caption}</TextMorph>
      </motion.button>
      <AnimatePresence>
        {menu ? (
          <Popover label={`${cue.name} actions`} anchor={NO_ANCHOR} className={styles.cardMenu} style={{ left: menu.x, top: menu.y }} plain onClose={closeMenu}>
            <MenuItem
              onSelect={() => {
                setMenu(null);
                onDuplicate();
              }}
            >
              Duplicate
            </MenuItem>
            <MenuItem
              onSelect={() => {
                setMenu(null);
                setProblem(null);
                setEditing(true);
              }}
            >
              Rename
            </MenuItem>
          </Popover>
        ) : null}
      </AnimatePresence>
      {editing ? (
        <NameField
          name={cue.name}
          others={others}
          onProblem={setProblem}
          onDone={(next) => {
            setEditing(false);
            setProblem(null);
            if (next) onRename(next);
          }}
        />
      ) : null}
      {removable ? (
        <motion.button
          type="button"
          className={styles.cardRemove}
          initial={false}
          animate={{ width: armed ? confirmWidth : ICON }}
          transition={reduced ? { duration: 0 } : SWAP}
          aria-label={
            armed ? `Confirm removing ${cue.name}` : `Remove ${cue.name}`
          }
          data-ruido={armed ? "close" : undefined}
          data-ruido-emphasis="subtle"
          onClick={() => (armed ? onRemove() : setArmed(true))}
          onBlur={() => setArmed(false)}
          onKeyDown={(event) => {
            if (event.key === "Escape") setArmed(false);
          }}
        >
          <motion.span
            className={styles.cross}
            aria-hidden="true"
            initial={false}
            animate={
              armed
                ? { opacity: 0, scale: 0.4, rotate: 90 }
                : { opacity: 1, scale: 1, rotate: 0 }
            }
            transition={reduced ? { duration: 0 } : SWAP}
          />
          <span className={styles.confirm}>
            <TextMorph respectReducedMotion>{armed ? "Confirm" : ""}</TextMorph>
          </span>
          <span ref={ruler} className={styles.confirmRuler} aria-hidden="true">
            Confirm
          </span>
        </motion.button>
      ) : null}
    </motion.div>
  );
}

interface CardsProps {
  cues: PackCue[];
  activeId: string;
  onPreview: (preview: Preview) => void;
  theme: Theme;
  emphasis: Emphasis;
  onSelect: (id: string) => void;
  onAdd: (template?: string) => void;
  onTry: (template: string) => void;
  onRemove: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onDuplicate: (id: string) => void;
}

function NewCard({
  onAdd,
  onTry,
  ref,
}: {
  onAdd: (template?: string) => void;
  onTry: (template: string) => void;
  ref?: Ref<HTMLDivElement>;
}) {
  const reduced = useReducedMotion();
  const [open, setOpen] = useState(false);
  const chevron = useRef<HTMLButtonElement>(null);

  return (
    <motion.div
      ref={ref}
      layout
      className={styles.newSlot}
      data-open={open || undefined}
      transition={reduced ? { duration: 0 } : SETTLE}
    >
      <button type="button" className={styles.newCard} onClick={() => onAdd()}>
        <span aria-hidden="true">+</span>
        New cue
      </button>
      <Trigger
        ref={chevron}
        open={open}
        label="New cue from a template"
        className={styles.newMenu}
        onClick={() => setOpen(!open)}
      >
        {null}
      </Trigger>
      <AnimatePresence>
        {open ? (
          <TemplateMenu
            label="New cue from a template"
            anchor={chevron}
            names={TEMPLATE_NAMES}
            className={styles.newPopover}
            onTry={onTry}
            onPick={(name) => {
              setOpen(false);
              onAdd(name);
            }}
            onClose={(refocus) => {
              setOpen(false);
              if (refocus) chevron.current?.focus();
            }}
          />
        ) : null}
      </AnimatePresence>
    </motion.div>
  );
}

export function CueCards({
  cues,
  activeId,
  onPreview,
  theme,
  emphasis,
  onSelect,
  onAdd,
  onTry,
  onRemove,
  onRename,
  onDuplicate,
}: CardsProps) {
  const names = cues.map((cue) => cue.name);

  return (
    <div className={styles.cards}>
      <AnimatePresence mode="popLayout" initial={false}>
        {cues.map((cue) => (
          <Card
            key={cue.id}
            cue={cue}
            theme={theme}
            emphasis={emphasis}
            active={cue.id === activeId}
            onPreview={onPreview}
            removable={cues.length > 1}
            others={names.filter((name) => name !== cue.name)}
            onSelect={() => onSelect(cue.id)}
            onRemove={() => onRemove(cue.id)}
            onRename={(name) => onRename(cue.id, name)}
            onDuplicate={() => onDuplicate(cue.id)}
          />
        ))}
        <NewCard key="new" onAdd={onAdd} onTry={onTry} />
      </AnimatePresence>
    </div>
  );
}
