"use client";

import { animate, AnimatePresence, motion, useReducedMotion, type AnimationPlaybackControls } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, ViewTransition, type MouseEvent } from "react";
import { SoundControls } from "@/components/sound/sound-controls";
import { ICONS } from "@/content/frameworks";
import { ALL_PAGES, SECTIONS } from "./pages";
import styles from "./styles.module.css";

const icons = new Map(Object.entries(ICONS));
const fold = { type: "spring", stiffness: 300, damping: 32 } as const;
const unfold = { ...fold, damping: 22 };

function SectionLinks({ links }: { links: typeof ALL_PAGES }) {
  const [active, setActive] = useState("");
  const reduced = useReducedMotion();
  const scroll = useRef<AnimationPlaybackControls | null>(null);

  function jump(event: MouseEvent<HTMLAnchorElement>) {
    if (reduced || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const { hash } = event.currentTarget;
    const heading = document.getElementById(hash.slice(1));
    if (!heading) return;

    event.preventDefault();
    scroll.current?.stop();
    const root = document.documentElement;
    const offset = parseFloat(getComputedStyle(root).scrollPaddingTop) || 0;
    const start = window.scrollY;
    const end = Math.max(0, Math.min(start + heading.getBoundingClientRect().top - offset, root.scrollHeight - window.innerHeight));
    // Preserve the current route state so a hash change does not trigger a page transition.
    if (location.hash !== hash) history.pushState(history.state, "", hash);
    scroll.current = animate(start, end, {
      duration: Math.min(0.78, 0.32 + Math.abs(end - start) / 5200),
      ease: [0.32, 0.05, 0.16, 1],
      onUpdate: (top) => window.scrollTo({ top, behavior: "instant" }),
      onComplete: () => heading.querySelector("a")?.focus({ preventScroll: true }),
    });
  }

  useEffect(() => {
    const stop = () => scroll.current?.stop();
    const events = ["wheel", "touchstart", "pointerdown", "keydown", "popstate"];
    events.forEach((name) => window.addEventListener(name, stop, { passive: true }));
    return () => {
      stop();
      events.forEach((name) => window.removeEventListener(name, stop));
    };
  }, []);

  useEffect(() => {
    const update = () => {
      const offset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1;
      let next = "";
      for (const link of links) {
        const heading = document.getElementById(link.href.split("#")[1]);
        if (heading && (atEnd || heading.getBoundingClientRect().top <= offset + 8)) next = link.href;
      }
      setActive(next);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [links]);

  return (
    <div className={styles.group}>
      {links.map(({ href, title }) => {
        const icon = icons.get(title);
        return (
          <a key={href} href={href} onClick={jump} aria-current={active === href ? "location" : undefined}
            data-ruido="select" data-ruido-emphasis="subtle">
            {icon && <span className={styles.icon}><Image {...icon} alt="" /></span>}
            {title}
          </a>
        );
      })}
    </div>
  );
}

function NavItem({ page }: { page: typeof ALL_PAGES[number] }) {
  const pathname = usePathname();
  const reduced = useReducedMotion();
  const current = pathname === page.href;
  const [collapsed, setCollapsed] = useState(false);
  if (!current && collapsed) setCollapsed(false);
  const open = current && !collapsed;

  const link = (
    <Link
      href={page.href}
      data-ruido="select"
      data-ruido-emphasis="subtle"
      aria-current={current ? "page" : undefined}
      aria-expanded={page.children ? open : undefined}
      onNavigate={(event) => {
        if (page.children && current) {
          event.preventDefault();
          setCollapsed(!collapsed);
        }
      }}
    >
      {page.title}
    </Link>
  );

  if (!page.children) return link;
  return (
    <div>
      {link}
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            className={styles.panel}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0, transition: reduced ? { duration: 0 } : fold }}
            transition={reduced ? { duration: 0 } : unfold}
          >
            <SectionLinks links={page.children} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function DocsNav() {
  return (
    <nav className={styles.sidebar} aria-label="Documentation">
      <ViewTransition name="docs-nav" update="glide" default="none">
        <div className={styles.sidebarInner}>
          <SoundControls className={styles.controls} />
          {SECTIONS.map((section) => (
            <div key={section.title} className={styles.group}>
              <h4>{section.title}</h4>
              {section.pages.map((page) => <NavItem key={page.href} page={page} />)}
            </div>
          ))}
        </div>
      </ViewTransition>
    </nav>
  );
}

export function Pager() {
  const pathname = usePathname();
  const index = ALL_PAGES.findIndex((page) => page.href === pathname);
  if (index === -1) return null;
  const previous = ALL_PAGES[index - 1];
  const next = ALL_PAGES[index + 1];
  return (
    <div className={styles.pager}>
      {previous ? (
        <Link
          href={previous.href}
          data-ruido="tap"
          data-ruido-emphasis="subtle"
        >
          <span>Previous</span>
          {previous.title}
        </Link>
      ) : (
        <span />
      )}
      {next ? (
        <Link
          href={next.href}
          data-ruido="tap"
          data-ruido-emphasis="subtle"
          className={styles.next}
        >
          <span>Next</span>
          {next.title}
        </Link>
      ) : null}
    </div>
  );
}
