import type { ReactNode } from "react";
import codeStyles from "@/components/code/code-block.module.css";
import styles from "@/surfaces/docs/styles.module.css";

export default function DocsCodeLayout({ children }: { children: ReactNode }) {
  return <div className={`${styles.codeLayout} ${codeStyles["no-scrollbar"]}`}>{children}</div>;
}
