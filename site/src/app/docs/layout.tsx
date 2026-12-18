import { ViewTransition, type ReactNode } from "react";
import { DocsNav, Pager } from "@/surfaces/docs/index";
import styles from "@/surfaces/docs/styles.module.css";

export default function DocsLayout({ children }: { children: ReactNode }) {
  return (
    <div className={styles.layout}>
      <ViewTransition name="docs-nav" update="glide" default="none">
        <DocsNav />
      </ViewTransition>
      <ViewTransition update="page" default="none">
        <article className={styles.article}>
          {children}
          <Pager />
        </article>
      </ViewTransition>
    </div>
  );
}
