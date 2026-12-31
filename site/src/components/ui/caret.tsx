"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import styles from "./caret.module.css";

const TEXT_TYPES = new Set([
  "text",
  "search",
  "email",
  "url",
  "tel",
  "password",
  "",
]);
const GAP = 2;
const HALF = 0.75;
const COPIED = [
  "boxSizing",
  "width",
  "paddingTop",
  "paddingRight",
  "paddingBottom",
  "paddingLeft",
  "borderTopWidth",
  "borderRightWidth",
  "borderBottomWidth",
  "borderLeftWidth",
  "borderStyle",
  "fontFamily",
  "fontSize",
  "fontWeight",
  "fontStyle",
  "fontStretch",
  "fontVariationSettings",
  "fontFeatureSettings",
  "letterSpacing",
  "lineHeight",
  "textTransform",
  "textIndent",
  "tabSize",
  "textAlign",
  "overflowWrap",
  "wordBreak",
] as const;

type Field = HTMLInputElement | HTMLTextAreaElement;

function asField(element: Element | null): Field | null {
  // The custom caret is outside the modal top layer. Keep the native caret there.
  if (element?.closest("dialog")) return null;
  if (element instanceof HTMLTextAreaElement) return element;
  if (
    element instanceof HTMLInputElement &&
    TEXT_TYPES.has(element.getAttribute("type") ?? "")
  )
    return element;
  return null;
}

const subscribe = () => () => {};

export function Caret() {
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const bar = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!mounted) return;
    const caret = bar.current;
    if (!caret) return;
    const mirror = document.createElement("div");
    const before = document.createTextNode("");
    const marker = document.createElement("span");
    const after = document.createTextNode("");
    mirror.className = styles.mirror;
    mirror.setAttribute("aria-hidden", "true");
    mirror.append(before, marker, after);
    document.body.appendChild(mirror);

    let field: Field | null = null;
    let frame = 0;
    let dirty = false;
    let last = "";
    let seen: unknown[] = [];

    const hide = () => {
      if (last === "") return;
      caret.dataset.hidden = "";
      last = "";
    };

    const draw = (target: Field, box: DOMRect) => {
      const start = target.selectionStart;
      const end = target.selectionEnd;
      if (start === null || start !== end) return hide();

      const style = getComputedStyle(target);
      for (const key of COPIED) mirror.style[key] = style[key];
      const multiline = target instanceof HTMLTextAreaElement;
      mirror.style.whiteSpace = multiline ? "pre-wrap" : "pre";
      mirror.style.width = `${target.offsetWidth}px`;
      before.data = target.value.slice(0, start);
      after.data = target.value.slice(start);

      const height =
        marker.getBoundingClientRect().height ||
        parseFloat(style.lineHeight) ||
        parseFloat(style.fontSize);
      const borderTop = parseFloat(style.borderTopWidth) || 0;
      const borderLeft = parseFloat(style.borderLeftWidth) || 0;
      const paddingTop = parseFloat(style.paddingTop) || 0;
      const paddingBottom = parseFloat(style.paddingBottom) || 0;
      const next = target.value[start];
      const trailing = next === undefined || next === "\n";
      const point = box.left + borderLeft + marker.offsetLeft - target.scrollLeft;
      const left = point + (trailing ? GAP : -HALF);
      const top = multiline
        ? box.top + borderTop + marker.offsetTop - target.scrollTop
        : box.top +
          borderTop +
          paddingTop +
          (target.clientHeight - paddingTop - paddingBottom - height) / 2;

      if (
        point < box.left - 1 ||
        point > box.right + 1 ||
        top + height < box.top ||
        top > box.bottom
      )
        return hide();

      const hit = document.elementFromPoint(Math.min(Math.max(point, box.left + 1), box.right - 1), top + height / 2);
      if (!hit || (hit !== target && !target.contains(hit))) return hide();

      const key = `${left.toFixed(2)},${top.toFixed(2)},${height.toFixed(2)},${target.value.length}`;
      if (key === last) return;
      last = key;
      delete caret.dataset.hidden;
      caret.style.transform = `translate(${left}px, ${top}px)`;
      caret.style.height = `${height}px`;
      caret.style.animation = "none";
      void caret.offsetWidth;
      caret.style.animation = "";
    };

    const mark = () => {
      dirty = true;
    };

    const release = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      hide();
      if (!field) return;
      field.style.caretColor = "";
      field.removeEventListener("input", mark);
      field.removeEventListener("keydown", mark);
      field.removeEventListener("keyup", mark);
      document.removeEventListener("selectionchange", mark);
      window.removeEventListener("scroll", mark, true);
      window.removeEventListener("resize", mark);
      field = null;
    };

    const tick = () => {
      frame = 0;
      const target = field;
      if (!target || document.activeElement !== target || !target.isConnected)
        return release();
      frame = requestAnimationFrame(tick);
      const box = target.getBoundingClientRect();
      const state = [
        target.value,
        target.selectionStart,
        target.selectionEnd,
        target.scrollLeft,
        target.scrollTop,
        box.left,
        box.top,
        box.width,
        box.height,
      ];
      if (!dirty && state.every((value, index) => value === seen[index]))
        return;
      seen = state;
      dirty = false;
      draw(target, box);
    };

    const focus = () => {
      const next = asField(document.activeElement);
      if (next === field) return;
      release();
      if (!next) return;
      field = next;
      next.style.caretColor = "transparent";
      next.addEventListener("input", mark);
      next.addEventListener("keydown", mark);
      next.addEventListener("keyup", mark);
      document.addEventListener("selectionchange", mark);
      window.addEventListener("scroll", mark, true);
      window.addEventListener("resize", mark);
      dirty = true;
      frame = requestAnimationFrame(tick);
    };

    focus();
    document.addEventListener("focusin", focus);
    document.addEventListener("focusout", focus);
    return () => {
      document.removeEventListener("focusin", focus);
      document.removeEventListener("focusout", focus);
      release();
      mirror.remove();
    };
  }, [mounted]);

  if (!mounted) return null;
  return createPortal(
    <span
      ref={bar}
      className={styles.caret}
      data-hidden=""
      aria-hidden="true"
    />,
    document.body,
  );
}
