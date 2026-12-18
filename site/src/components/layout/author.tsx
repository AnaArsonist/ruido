"use client";

import {
  AnimatePresence,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  useVelocity,
} from "motion/react";
import Image from "next/image";
import { useState, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { AUTHOR } from "@/content/site";
import { Squiggle } from "@/components/ui/squiggle";
import styles from "./author.module.css";

const FOLLOW = { stiffness: 600, damping: 40 };
const POP = { type: "spring", stiffness: 600, damping: 22 } as const;

export function Author({ className }: { className?: string }) {
  const [hovering, setHovering] = useState(false);
  const [armed, setArmed] = useState(false);
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const x = useSpring(pointerX, FOLLOW);
  const y = useSpring(pointerY, FOLLOW);
  const tilt = useTransform(useVelocity(x), [-900, 0, 900], [-14, 0, 14], {
    clamp: true,
  });
  const rotate = useSpring(tilt, { stiffness: 300, damping: 24 });

  const track = (event: PointerEvent) => {
    pointerX.set(event.clientX);
    pointerY.set(event.clientY);
  };

  return (
    <a
      href={AUTHOR.url}
      className={className}
      target="_blank"
      rel="noreferrer"
      data-ruido="tap"
      data-ruido-emphasis="subtle"
      onPointerEnter={(event) => {
        if (event.pointerType !== "mouse") return;
        pointerX.jump(event.clientX);
        pointerY.jump(event.clientY);
        x.jump(event.clientX);
        y.jump(event.clientY);
        setArmed(true);
        setHovering(true);
      }}
      onPointerMove={track}
      onPointerLeave={() => setHovering(false)}
    >
      <Squiggle>{AUTHOR.name}</Squiggle>
      {!armed
        ? null
        : createPortal(
            <AnimatePresence>
              {hovering ? (
                <motion.span className={styles.follower} style={{ x, y }}>
                  <motion.span
                    className={styles.avatar}
                    style={{ rotate }}
                    initial={{ scale: 0.8, opacity: 0, y: 4, rotate: -24 }}
                    animate={{ scale: 1, opacity: 1, y: 0, rotate: 0 }}
                    exit={{
                      scale: 0,
                      opacity: 0,
                      y: 4,
                      rotate: -24,
                      transition: { duration: 0.15 },
                    }}
                    transition={POP}
                  >
                    <Image src={AUTHOR.avatar} width={48} height={48} alt="" />
                  </motion.span>
                </motion.span>
              ) : null}
            </AnimatePresence>,
            document.body,
          )}
    </a>
  );
}
