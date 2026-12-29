import type { ReactNode } from "react";
import codeStyles from "@/components/code/code-block.module.css";
import styles from "@/surfaces/docs/styles.module.css";

export default function FrameworksLayout({ children }: { children: ReactNode }) {
  return <div className={`${styles.frameworks} ${codeStyles["no-scrollbar"]}`}>{children}</div>;
}
