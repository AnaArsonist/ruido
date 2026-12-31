"use client";

import { play } from "@anaarsonist/ruido";
import { useAnimate, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { search, type SearchEntry } from "@/content/search";
import { ALL_PAGES } from "@/surfaces/docs/pages";
import styles from "./search.module.css";

const shortcuts = [
  ...ALL_PAGES.slice(0, 2).map(({ title, href }) => ({ title, href, section: "Docs" })),
  { title: "Playground", href: "/playground", section: "ruido" },
  { title: "Soundpacks", href: "/soundpacks", section: "ruido" },
  { title: "Showcase", href: "/showcase", section: "ruido" },
];

function Magnifier() {
  return (
    <svg aria-hidden="true" width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
      <circle cx="8.5" cy="8.5" r="6" />
      <path d="m13 13 4.5 4.5" />
    </svg>
  );
}

export function Search() {
  const [dialog, animate] = useAnimate<HTMLDialogElement>();
  const reduced = useReducedMotion();
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState<SearchEntry[]>();
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const results = query.trim() ? search(index ?? [], query) : shortcuts;

  const open = useCallback(() => {
    dialog.current.showModal();
    play("open");
    if (!reduced) {
      animate(dialog.current, {
        opacity: [0, 1],
        transform: ["translateY(-8px) scale(0.98)", "translateY(0) scale(1)"],
      }, { duration: 0.18, ease: [0.2, 0, 0, 1] });
    }
    input.current?.focus();
    if (index) return;
    setFailed(false);
    fetch("/search-index.json")
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then(setIndex)
      .catch(() => setFailed(true));
  }, [animate, dialog, index, reduced]);

  const close = useCallback(async (cue: "close" | "select" = "close") => {
    const menu = dialog.current;
    if (!menu?.open || menu.hasAttribute("data-closing")) return;
    menu.setAttribute("data-closing", "");
    play(cue);
    if (!reduced) {
      await animate(menu, {
        opacity: 0,
        transform: "translateY(-6px) scale(0.98)",
      }, { duration: 0.14, ease: [0.4, 0, 1, 1] });
    }
    menu.close();
    menu.removeAttribute("data-closing");
    menu.style.removeProperty("opacity");
    menu.style.removeProperty("transform");
  }, [animate, dialog, reduced]);

  useEffect(() => {
    const toggle = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== "k") return;
      event.preventDefault();
      if (event.repeat) return;
      if (dialog.current?.open) void close();
      else open();
    };
    window.addEventListener("keydown", toggle);
    return () => window.removeEventListener("keydown", toggle);
  }, [close, dialog, open]);

  const reset = (value: string) => {
    setQuery(value);
    setActive(0);
    if (list.current) list.current.scrollTop = 0;
  };

  return (
    <>
      <button className={styles.trigger} aria-label="Search" aria-haspopup="dialog" aria-keyshortcuts="Meta+k Control+k" onClick={open}>
        <Magnifier />
        <span aria-hidden="true">⌘K</span>
      </button>
      <dialog ref={dialog} className={styles.dialog} aria-label="Search ruido" onClose={() => reset("")}
        onCancel={(event) => { event.preventDefault(); void close(); }}
        onClick={(event) => { if (event.target === event.currentTarget) void close(); }}>
        <div className={styles.panel}>
          <div className={styles.bar}>
            <Magnifier />
            <input ref={input} role="combobox" aria-label="Search docs and pages" placeholder="Search docs and pages…"
              data-ruido="type" data-ruido-emphasis="subtle"
              aria-expanded="true" aria-controls="search-results" aria-autocomplete="list" autoComplete="off" spellCheck={false}
              aria-activedescendant={results[active] ? `result-${active}` : undefined}
              value={query} maxLength={200} onChange={(event) => reset(event.target.value)}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing || !results.length) return;
                if (event.key === "Enter") {
                  event.preventDefault();
                  list.current?.querySelector<HTMLAnchorElement>('[aria-selected="true"]')?.click();
                } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                  event.preventDefault();
                  const next = (active + (event.key === "ArrowDown" ? 1 : -1) + results.length) % results.length;
                  if (next !== active) play("select", { emphasis: "subtle" });
                  setActive(next);
                  document.getElementById(`result-${next}`)?.scrollIntoView({ block: "nearest" });
                }
              }}
            />
            <button aria-label="Close search" onClick={() => void close()}>Esc</button>
          </div>
          <div className={styles.list} id="search-results" role="listbox" aria-label="Pages" ref={list}>
            {results.map(({ title, section, href }, i) => (
              <Link key={href} href={href} id={`result-${i}`} role="option" aria-selected={i === active}
                className={styles.result} tabIndex={-1} prefetch={false}
                onPointerMove={(event) => { if (event.pointerType === "mouse") setActive(i); }}
                onClick={() => void close("select")}>
                <span>{title}</span>
                <small>{section}</small>
              </Link>
            ))}
          </div>
          <div role="status" className={results.length ? "visually-hidden" : styles.message}>
            {results.length ? `${results.length} results` : failed ? "Couldn’t load search. Close and reopen to retry." :
              !index ? "Searching…" : "No results. Try a different keyword."}
          </div>
        </div>
      </dialog>
    </>
  );
}
