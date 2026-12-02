"use client";

import {
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import * as Popover from "@radix-ui/react-popover";
import { cn } from "@/lib/utils";

const narrowQuery = "(max-width: 767.98px)";

/** A zero-height line across the viewport, 0.5rem below the site header. */
const sheetAnchor = {
  current: {
    getBoundingClientRect() {
      const header =
        Number.parseFloat(
          getComputedStyle(document.documentElement).getPropertyValue(
            "--site-header-height",
          ),
        ) || 0;
      return new DOMRect(8, header + 8, window.innerWidth - 16, 0);
    },
  },
};

/** True below the md breakpoint, where choices open as a full-width sheet. */
export function useNarrow() {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(narrowQuery);
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    },
    () => window.matchMedia(narrowQuery).matches,
    () => false,
  );
}

/** Moves focus between the `selector` items inside the current target with
 * the arrow keys, Home and End. */
export function moveFocus(
  event: KeyboardEvent<HTMLElement>,
  selector = "[role=option]",
) {
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
  const items = [
    ...event.currentTarget.querySelectorAll<HTMLElement>(selector),
  ];
  if (!items.length) return;
  event.preventDefault();
  const index = items.indexOf(document.activeElement as HTMLElement);
  const next =
    event.key === "Home"
      ? 0
      : event.key === "End"
        ? items.length - 1
        : event.key === "ArrowDown"
          ? Math.min(index + 1, items.length - 1)
          : Math.max(index - 1, 0);
  items[next].focus();
}

/** The popover of one blank: next to the trigger on wide screens, a sheet
 * across the viewport (below the site header) on narrow ones. */
export function SentencePopover({
  open,
  onOpenChange,
  trigger,
  children,
  width = "22rem",
  label,
  focusSelector = "[aria-selected=true], [role=option]",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: ReactElement;
  children: ReactNode;
  /** Width on wide screens. */
  width?: string;
  /** Accessible name of the dialog. */
  label: string;
  /** What receives focus on open; the first match wins. */
  focusSelector?: string;
}) {
  const narrow = useNarrow();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [align, setAlign] = useState<"start" | "end">("start");
  // Popovers always open downward (never over the site header). Before
  // opening, bring a trigger low on the screen up to the middle, and open
  // towards the left when the popover would leave the screen on the right.
  const changeOpen = (next: boolean) => {
    const trigger = triggerRef.current;
    if (next && trigger && !narrow) {
      const rect = trigger.getBoundingClientRect();
      const px = Number.parseFloat(width) * 16;
      setAlign(rect.left + px > window.innerWidth - 16 ? "end" : "start");
      if (window.innerHeight - rect.bottom < 380)
        trigger.scrollIntoView({
          block: "center",
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
            .matches
            ? "auto"
            : "smooth",
        });
    }
    onOpenChange(next);
  };
  return (
    <Popover.Root open={open} onOpenChange={changeOpen}>
      {narrow && (
        // On narrow screens the list opens as a sheet across the viewport,
        // just below the site header. A virtual anchor, so that it also
        // works for popovers inside another popover (whose wrapper has a
        // transform that would move a fixed element).
        <Popover.Anchor virtualRef={sheetAnchor} />
      )}
      <Popover.Trigger asChild ref={triggerRef}>
        {trigger}
      </Popover.Trigger>
      {narrow &&
        open &&
        createPortal(
          <div
            aria-hidden
            className="fixed inset-0 z-40 animate-in bg-un-black/25 fade-in-0 motion-reduce:animate-none"
          />,
          document.body,
        )}
      <Popover.Portal>
        <Popover.Content
          aria-label={label}
          side="bottom"
          align={narrow ? "start" : align}
          sideOffset={narrow ? 0 : 10}
          avoidCollisions={false}
          collisionPadding={16}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            const root = event.currentTarget as HTMLElement | null;
            for (const selector of focusSelector.split(",")) {
              const target = root?.querySelector<HTMLElement>(selector.trim());
              if (target) {
                target.focus();
                return;
              }
            }
          }}
          className={cn(
            "z-50 flex flex-col overflow-hidden rounded-2xl border border-un-black/5 bg-white text-foreground outline-none",
            "shadow-[0_1px_2px_rgb(0_0_0/0.05),0_8px_24px_-6px_rgb(0_0_0/0.14),0_24px_56px_-12px_rgb(0_0_0/0.16)]",
            "origin-(--radix-popover-content-transform-origin) data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 motion-reduce:animate-none",
            narrow
              ? "max-h-[min(80dvh,calc(100dvh-var(--site-header-height,0px)-1.5rem))] w-(--radix-popper-anchor-width)"
              : "max-h-[min(34rem,var(--radix-popover-content-available-height))] max-w-[calc(100vw-2rem)]",
          )}
          style={narrow ? undefined : { width }}
        >
          {children}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function PopoverHeading({
  children,
  aside,
}: {
  children: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <div className="flex shrink-0 items-center justify-between gap-3 px-4 pt-4 pb-2">
      <span className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">
        {children}
      </span>
      {aside}
    </div>
  );
}
