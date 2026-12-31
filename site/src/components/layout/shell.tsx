"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, ViewTransition, type ReactNode } from "react";
import { REPO_URL, VERSION } from "@/content/site";
import { Search } from "./search";
import { Author } from "./author";
import { Pronounce } from "./pronounce";
import { Volume } from "@/components/sound/volume";
import { Caret } from "@/components/ui/caret";
import styles from "./shell.module.css";

const TAGLINE = "A signature sound for every site.";

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const home = pathname === "/";
  const header = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    const reset = () => root.style.setProperty("--page-shift", "0px");
    const measure = (event: MouseEvent) => {
      const bar = header.current;
      const column = bar?.parentElement;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!bar || !column || !link) return;
      const internal = link.origin === location.origin && link.pathname !== location.pathname && !link.target && !link.hasAttribute("download");
      if (!internal || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return reset();
      const resting = column.getBoundingClientRect().top + window.scrollY + parseFloat(getComputedStyle(column).paddingTop) + parseFloat(getComputedStyle(bar).marginTop);
      root.style.setProperty("--page-shift", `${Math.max(0, resting - bar.getBoundingClientRect().top)}px`);
    };
    document.addEventListener("click", measure, true);
    window.addEventListener("popstate", reset);
    return () => {
      document.removeEventListener("click", measure, true);
      window.removeEventListener("popstate", reset);
    };
  }, []);

  return (
    <div className={styles.frame}>
      <main className={styles.column}>
        <header ref={header} className={styles.header} style={{ viewTransitionName: "header" }}>
          <div className={styles.title}>
            <div className={styles.name}>
              {home ? (
                <h1 className={styles.heading}>
                  <Link href="/" className={styles.brand} data-ruido="tap" data-ruido-emphasis="subtle">
                    ruido
                  </Link>
                </h1>
              ) : (
                <Link href="/" className={styles.brand} data-ruido="tap" data-ruido-emphasis="subtle">
                  ruido
                </Link>
              )}
              <Pronounce word="ruido" />
            </div>
            <p>{TAGLINE}</p>
          </div>
          <nav className={styles.links}>
            <Search />
            <Link
              href="/docs"
              data-ruido="tap"
              data-ruido-emphasis="subtle"
              aria-current={pathname.startsWith("/docs") ? "page" : undefined}
            >
              Docs
            </Link>
            <Link
              href="/soundpacks"
              data-ruido="tap"
              data-ruido-emphasis="subtle"
              aria-current={pathname === "/soundpacks" ? "page" : undefined}
            >
              Soundpacks
            </Link>
            <a href={REPO_URL} className={styles.github} aria-label="GitHub" data-ruido="tap" data-ruido-emphasis="subtle" />
          </nav>
        </header>

        <ViewTransition name={`page${pathname.replace(/[^\w-]/g, "-")}`} update="page" default="none">
          {children}
        </ViewTransition>

        <ViewTransition name="footer" update="glide" default="none">
          <footer className={styles.footer}>
            <div className={styles.credits}>
              <p className={styles.byline}>
                Made with love by
                <Author className={styles.author} />
              </p>
              <p className={styles.meta}>
                <span>v{VERSION}</span>
                <a href={REPO_URL} data-ruido="tap" data-ruido-emphasis="subtle">
                  GitHub
                </a>
                <Link
                  href="/playground"
                  data-ruido="open"
                  data-ruido-emphasis="subtle"
                  aria-current={pathname === "/playground" ? "page" : undefined}
                >
                  Playground
                </Link>
                <Link
                  href="/soundpacks"
                  data-ruido="tap"
                  data-ruido-emphasis="subtle"
                  aria-current={pathname === "/soundpacks" ? "page" : undefined}
                >
                  Soundpacks
                </Link>
                <Link
                  href="/showcase"
                  data-ruido="tap"
                  data-ruido-emphasis="subtle"
                  aria-current={pathname === "/showcase" ? "page" : undefined}
                >
                  Showcase
                </Link>
              </p>
            </div>
            <Volume />
          </footer>
        </ViewTransition>
      </main>
      <Caret />
    </div>
  );
}
