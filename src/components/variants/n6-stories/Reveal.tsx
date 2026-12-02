"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ElementType,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";
import styles from "./stories.module.css";

/** Reveal state of an element: `shown` once it has come into view (stays
 * true); `armed` while it waits below the fold. Content is hidden only when
 * armed, so it stays visible without JS, in print and for find-in-page
 * (C9); elements already in view on load are never hidden. */
export function useShown<T extends Element>() {
  const ref = useRef<T>(null);
  const [state, setState] = useState<"idle" | "armed" | "shown">("idle");
  const shown = state === "shown";
  useEffect(() => {
    const element = ref.current;
    if (!element || shown) return;
    const observer = new IntersectionObserver(
      ([entry]) => setState(entry.isIntersecting ? "shown" : "armed"),
      { rootMargin: "0px 0px -8% 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [shown]);
  return [ref, shown, state === "armed"] as const;
}

/** Attributes for a revealed element: `data-shown` / `data-armed`. */
export function revealData(shown: boolean, armed: boolean) {
  return {
    "data-shown": shown ? "" : undefined,
    "data-armed": armed ? "" : undefined,
  };
}

/** Fades and slides its content in when it scrolls into view. Without
 * motion (prefers-reduced-motion) it simply shows. */
export function Reveal({
  as: Tag = "div",
  delay = 0,
  className,
  style,
  children,
}: {
  as?: ElementType;
  delay?: number;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const [ref, shown, armed] = useShown<HTMLElement>();
  return (
    <Tag
      ref={ref}
      {...revealData(shown, armed)}
      className={cn(styles.reveal, className)}
      style={{ ...style, transitionDelay: delay ? `${delay}ms` : undefined }}
    >
      {children}
    </Tag>
  );
}
