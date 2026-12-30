import Link from "next/link";
import { Squiggle } from "@/components/ui/squiggle";
import styles from "./styles.module.css";

export function PageNotFound() {
  return (
    <section className={styles.section}>
      <h1>Page not found</h1>
      <p className={styles.prose}>
        Nothing plays at this address. Go back to the{" "}
        <Link href="/" data-ruido="tap" data-ruido-emphasis="subtle">
          <Squiggle>homepage</Squiggle>
        </Link>
        , read the{" "}
        <Link href="/docs" data-ruido="tap" data-ruido-emphasis="subtle">
          <Squiggle>docs</Squiggle>
        </Link>{" "}
        or make a sound in the{" "}
        <Link href="/playground" data-ruido="open" data-ruido-emphasis="subtle">
          <Squiggle>playground</Squiggle>
        </Link>
        .
      </p>
    </section>
  );
}
