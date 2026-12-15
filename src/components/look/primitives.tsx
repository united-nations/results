"use client";

import {
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatValue } from "./format";
import styles from "./look.module.css";

/** Small sentence-case heading above a title (no all-caps, owner 10 Dec
 * 2026). Uses `--area-ink` when set. */
export function Eyebrow({
  className,
  as: Tag = "p",
  ...props
}: ComponentProps<"p"> & { as?: "p" | "span" | "div" }) {
  return <Tag className={cn(styles.eyebrow, className)} {...props} />;
}

const longCompact = new Intl.NumberFormat("en-US", {
  notation: "compact",
  compactDisplay: "long",
  maximumFractionDigits: 1,
});

/** A big tabular number: light by default, bold for emphasis. */
export function BigNumber({
  value,
  percent = false,
  scale,
  currency,
  unit,
  size = "md",
  weight = "light",
  className,
}: {
  value: number;
  percent?: boolean;
  /** Word after the number in unit style: "million", "billion". */
  scale?: string;
  /** "USD" puts a "$" before the number. */
  currency?: "USD";
  /** Measure word after the number and scale: "hectares", "days". With
   * it, a value from one million on reads "1.6 million hectares", not
   * "1.6M hectares". */
  unit?: string;
  size?: "sm" | "md" | "lg";
  weight?: "light" | "bold";
  className?: string;
}) {
  const long =
    !percent && !scale && unit && Math.abs(value) >= 1_000_000
      ? longCompact.formatToParts(value)
      : null;
  const text = long
    ? long
        .filter((part) => part.type !== "compact" && part.type !== "literal")
        .map((part) => part.value)
        .join("")
    : formatValue(value, false);
  const longScale = long?.find((part) => part.type === "compact")?.value;
  const words = [scale ?? longScale, unit].filter(Boolean).join(" ");
  return (
    <span
      className={cn(styles.bigNumber, className)}
      data-size={size}
      data-weight={weight}
    >
      {currency === "USD" && "$"}
      {text}
      {percent && <span className={styles.unit}>%</span>}
      {!percent && words && <span className={styles.unit}> {words}</span>}
    </span>
  );
}

/** A static rounded label. `solid` and `outline` use `--area-ink`. */
export function Pill({
  tone = "tint",
  icon: Icon,
  className,
  children,
  ...props
}: ComponentProps<"span"> & {
  tone?: "solid" | "outline" | "tint" | "glass";
  icon?: LucideIcon;
}) {
  return (
    <span className={cn(styles.pill, className)} data-tone={tone} {...props}>
      {Icon && <Icon aria-hidden />}
      {children}
    </span>
  );
}

export type PillToggleOption<T extends string> = {
  value: T;
  label: ReactNode;
  icon?: LucideIcon;
};

/** Segmented choice between a few options (E2): thin outline track, ink
 * thumb with white text that slides to the chosen option. For sort choices
 * use SortMenu. ARIA radiogroup with roving focus
 * (arrow keys, Home, End). */
export function PillToggle<T extends string>({
  options,
  value,
  onChange,
  label,
  tone = "light",
  className,
}: {
  options: PillToggleOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Accessible name of the group. */
  label: string;
  tone?: "light" | "onPhoto";
  className?: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const track = useRef<HTMLDivElement>(null);
  const [thumb, setThumb] = useState<{ x: number; width: number }>();
  const index = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );

  useLayoutEffect(() => {
    const measure = () => {
      const button = refs.current[index];
      if (button) setThumb({ x: button.offsetLeft, width: button.offsetWidth });
    };
    measure();
    const observer = new ResizeObserver(measure);
    if (track.current) observer.observe(track.current);
    return () => observer.disconnect();
  }, [index, options.length]);

  const move = (event: KeyboardEvent, current: number) => {
    const last = options.length - 1;
    const next =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? current === last
          ? 0
          : current + 1
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? current === 0
            ? last
            : current - 1
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : null;
    if (next === null) return;
    event.preventDefault();
    onChange(options[next].value);
    refs.current[next]?.focus();
  };

  return (
    <div
      ref={track}
      role="radiogroup"
      aria-label={label}
      className={cn(styles.toggle, className)}
      data-tone={tone}
    >
      {thumb && (
        <span
          aria-hidden
          className={styles.thumb}
          style={{
            width: thumb.width,
            transform: `translateX(${thumb.x}px)`,
          }}
        />
      )}
      {options.map((option, optionIndex) => {
        const Icon = option.icon;
        const checked = optionIndex === index;
        return (
          <button
            key={option.value}
            ref={(element) => {
              refs.current[optionIndex] = element;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            className={styles.toggleOption}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => move(event, optionIndex)}
          >
            {Icon && <Icon aria-hidden />}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/** A selectable filter chip with optional icon and count. Selection is a
 * UN-blue fill (aria-pressed); focus is a ring. */
export function Chip({
  selected = false,
  icon: Icon,
  count,
  className,
  children,
  ...props
}: Omit<ComponentProps<"button">, "type"> & {
  selected?: boolean;
  icon?: LucideIcon;
  count?: number;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(styles.chip, className)}
      {...props}
    >
      {Icon && <Icon aria-hidden />}
      <span>{children}</span>
      {count !== undefined && (
        <span className={styles.chipCount}>{formatValue(count)}</span>
      )}
    </button>
  );
}

/** The one "see more" action of the views: `primary` is a UN-blue filled
 * pill ("See all 297 results"), `secondary` an area-tint pill with area ink
 * ("Show all 20 results of this programme"). A button, or a link with
 * `href`. */
export function ActionPill({
  variant = "secondary",
  icon: Icon,
  className,
  children,
  ...props
}: (
  | (Omit<ComponentProps<"button">, "type"> & { href?: undefined })
  | (ComponentProps<"a"> & { href: string })
) & {
  variant?: "primary" | "secondary";
  icon?: LucideIcon;
}) {
  const content = (
    <>
      {children}
      {Icon && <Icon aria-hidden />}
    </>
  );
  const classes = cn(styles.action, className);
  if (props.href !== undefined)
    return (
      <a
        {...(props as ComponentProps<"a">)}
        className={classes}
        data-variant={variant}
      >
        {content}
      </a>
    );
  return (
    <button
      type="button"
      {...(props as Omit<ComponentProps<"button">, "type">)}
      className={classes}
      data-variant={variant}
    >
      {content}
    </button>
  );
}

type HeadingTag = "h1" | "h2" | "h3" | "h4" | "p" | "span" | "div";

/** Page hero title (one per page): 300 light; `lead` is set 700 before the
 * rest, e.g. lead="Nine stories" + children=" of what was achieved". */
export function DisplayTitle({
  as: Tag = "h2",
  lead,
  size = "default",
  className,
  children,
  ...props
}: Omit<ComponentProps<"h2">, "ref"> & {
  as?: HeadingTag;
  lead?: ReactNode;
  /** "page": the view title of a page with a versioned header (28–36px);
   * also the country name in the country box. */
  size?: "default" | "hero" | "page";
}) {
  return (
    <Tag className={cn(styles.display, className)} data-size={size} {...props}>
      {lead && <span className={styles.displayLead}>{lead}</span>}
      {children}
    </Tag>
  );
}

/** In-page section title: 700; an optional `light` tail is set 300
 * ("Start with" + light " a question"). */
export function SectionTitle({
  as: Tag = "h2",
  light,
  className,
  children,
  ...props
}: Omit<ComponentProps<"h2">, "ref"> & {
  as?: HeadingTag;
  light?: ReactNode;
}) {
  return (
    <Tag className={cn(styles.section, className)} {...props}>
      {children}
      {light && <span className={styles.light}>{light}</span>}
    </Tag>
  );
}

/** Card and panel title: 20px/600. */
export function SubTitle({
  as: Tag = "h3",
  className,
  ...props
}: Omit<ComponentProps<"h3">, "ref"> & { as?: HeadingTag }) {
  return <Tag className={cn(styles.sub, className)} {...props} />;
}

/** Class names of the type scale, for elements that are not headings. */
export const textStyles = {
  display: styles.display,
  section: styles.section,
  sub: styles.sub,
  figure: styles.figure,
} as const;
