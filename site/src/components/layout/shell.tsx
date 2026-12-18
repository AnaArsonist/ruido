"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ViewTransition, type ReactNode } from "react";
import { REPO_URL, VERSION } from "@/content/site";
import { Author } from "./author";
import { Pronounce } from "./pronounce";
import { Volume } from "@/components/sound/volume";
import styles from "./shell.module.css";

const TAGLINE = "Interaction sounds, built from layers.";

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const home = pathname === "/";

  return (
    <div className={styles.frame}>
      <main className={styles.column}>
        <header className={styles.header}>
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
            <Link
              href="/docs"
              data-ruido="tap"
              data-ruido-emphasis="subtle"
              aria-current={pathname.startsWith("/docs") ? "page" : undefined}
            >
              Docs
            </Link>
            <a href={REPO_URL} className={styles.github} aria-label="GitHub" data-ruido="tap" data-ruido-emphasis="subtle" />
          </nav>
        </header>

        <ViewTransition update="page" default="none">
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
              </p>
            </div>
            <Volume />
          </footer>
        </ViewTransition>
      </main>
    </div>
  );
}
