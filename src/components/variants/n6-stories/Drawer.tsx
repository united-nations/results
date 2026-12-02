"use client";

import type { CSSProperties, ReactNode } from "react";
import Image from "next/image";
import * as Dialog from "@radix-ui/react-dialog";
import { ChevronLeft, X } from "lucide-react";
import { withBasePath } from "@/lib/paths";
import type { PriorityAreaPhoto } from "@/lib/priority-area-context";
import { cn } from "@/lib/utils";
import { tint } from "./model";

/** Side panel of the Stories view: a photo or an area-tinted header, then
 * free content. */
export function Drawer({
  open,
  onClose,
  eyebrow,
  title,
  subtitle,
  color,
  photo,
  returnFocus,
  onBack,
  backLabel,
  children,
}: {
  open: boolean;
  onClose: () => void;
  eyebrow: string;
  title: string;
  subtitle?: ReactNode;
  color: string;
  photo?: PriorityAreaPhoto | null;
  /** The button that opened the panel; focus goes back to it. */
  returnFocus?: HTMLElement | null;
  /** A "Back" link above the title, e.g. to the list of results. */
  onBack?: () => void;
  backLabel?: string;
  children: ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] motion-safe:data-[state=open]:animate-in motion-safe:data-[state=open]:fade-in-0" />
        <Dialog.Content
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            // Never let focus fall to the page body; null while the panel
            // hands over to another panel.
            event.preventDefault();
            if (returnFocus?.isConnected) returnFocus.focus();
          }}
          className="fixed inset-y-0 end-0 z-50 flex h-dvh w-full flex-col overflow-y-auto overscroll-contain bg-[#f7f5f1] shadow-2xl motion-safe:duration-300 motion-safe:data-[state=open]:animate-in motion-safe:data-[state=open]:slide-in-from-right sm:max-w-[40rem]"
          style={{ "--area": color } as CSSProperties}
        >
          <header
            className={cn(
              "relative isolate shrink-0 overflow-hidden px-6 pb-6 sm:px-10",
              photo ? "pt-28 text-white sm:pt-36" : "pt-8",
            )}
            style={
              photo ? { background: color } : { background: tint(color, 16) }
            }
          >
            {photo && (
              <>
                <Image
                  src={withBasePath(photo.src)}
                  alt=""
                  width={photo.width}
                  height={photo.height}
                  sizes="48rem"
                  className="absolute inset-0 -z-20 size-full object-cover"
                />
                <span
                  aria-hidden="true"
                  className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/45 to-black/10"
                />
              </>
            )}
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className={cn(
                  "mb-4 inline-flex items-center gap-1 rounded-full text-sm font-medium hover:underline hover:underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2",
                  photo
                    ? "text-white focus-visible:outline-white"
                    : "text-un-blue-text focus-visible:outline-ring",
                )}
              >
                <ChevronLeft aria-hidden="true" className="size-4" />
                {backLabel ?? "Back"}
              </button>
            )}
            <p
              className={cn(
                "flex items-center gap-2 text-xs font-semibold tracking-[0.14em] uppercase",
                photo ? "text-white/80" : "text-foreground/70",
              )}
            >
              {!photo && (
                <span
                  aria-hidden="true"
                  className="size-2.5 rounded-full"
                  style={{ background: color }}
                />
              )}
              {eyebrow}
            </p>
            <Dialog.Title
              className={cn(
                "mt-2 text-[1.875rem] leading-[1.15] font-bold tracking-tight",
                !photo && "text-foreground",
              )}
            >
              {title}
            </Dialog.Title>
            {subtitle && (
              <div
                className={cn(
                  "mt-2 text-base",
                  photo ? "text-white/85" : "text-foreground/75",
                )}
              >
                {subtitle}
              </div>
            )}
            <Dialog.Close
              aria-label="Close"
              className={cn(
                "absolute end-4 top-4 inline-flex size-10 items-center justify-center rounded-full backdrop-blur transition-colors focus-visible:outline-2 focus-visible:outline-offset-2",
                photo
                  ? "bg-black/35 text-white hover:bg-black/55 focus-visible:outline-white"
                  : "bg-white/70 text-foreground hover:bg-white focus-visible:outline-ring",
              )}
            >
              <X aria-hidden="true" className="size-5" />
            </Dialog.Close>
          </header>
          <div className="flex-1 px-6 py-8 sm:px-10">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
