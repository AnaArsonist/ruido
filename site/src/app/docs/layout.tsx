import type { ReactNode } from "react";
import { DocsNav, Pager } from "@/surfaces/docs/index";
import styles from "@/surfaces/docs/styles.module.css";

export default function DocsLayout({ children }: { children: ReactNode }) {
  return (
    <div className={styles.layout}>
      <DocsNav />
      <article className={styles.article}>
        {children}
        <Pager />
      </article>
    </div>
  );
}
