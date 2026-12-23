"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ViewTransition } from "react";
import { SoundControls } from "@/components/sound/sound-controls";
import { ALL_PAGES, SECTIONS } from "./pages";
import styles from "./styles.module.css";

export function DocsNav() {
  const pathname = usePathname();
  return (
    <nav className={styles.sidebar} aria-label="Documentation">
      <ViewTransition name="docs-nav" update="glide" default="none">
        <div className={styles.sidebarInner}>
          <SoundControls className={styles.controls} />
          {SECTIONS.map((section) => (
            <div key={section.title} className={styles.group}>
              <h4>{section.title}</h4>
              {section.pages.map((page) => (
                <Link
                  key={page.href}
                  href={page.href}
                  data-ruido="select"
                  data-ruido-emphasis="subtle"
                  aria-current={pathname === page.href ? "page" : undefined}
                >
                  {page.title}
                </Link>
              ))}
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
