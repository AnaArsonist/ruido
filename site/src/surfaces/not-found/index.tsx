import Link from "next/link";
import styles from "./styles.module.css";

export function PageNotFound() {
  return (
    <section className={styles.section}>
      <div className={styles.copy}>
        <h1>Page not found</h1>
        <p>We listened closely. Nothing.</p>
      </div>
      <Link href="/" className={styles.home} data-ruido="tap" data-ruido-release="" data-ruido-emphasis="strong">
        <svg className={styles.arrow} width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
          <path
            d="M12 7H2M6.25 2.75 2 7l4.25 4.25"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        Back to home
      </Link>
    </section>
  );
}
