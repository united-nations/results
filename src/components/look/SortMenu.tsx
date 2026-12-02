"use client";

import * as Menu from "@radix-ui/react-dropdown-menu";
import { Check, ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import styles from "./sort.module.css";

export type SortMenuOption<T extends string> = {
  value: T;
  /** Words that finish the sentence: "most results", "largest first". */
  label: ReactNode;
};

/** Text sort control (E2): "Sorted by **most results** ▾" opens a small
 * menu of choices. Use it in place of a toggle for any sort choice. Keyboard
 * and ARIA come from the Radix dropdown menu (radio items). */
export function SortMenu<T extends string>({
  options,
  value,
  onChange,
  label = "Sort order",
  lead = "Sorted by",
  tone = "light",
  align = "end",
  className,
}: {
  options: SortMenuOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Accessible name of the menu. */
  label?: string;
  /** Words before the chosen option. */
  lead?: ReactNode;
  tone?: "light" | "onPhoto";
  align?: "start" | "end";
  className?: string;
}) {
  const current = options.find((option) => option.value === value);
  if (!current) {
    throw new Error(`SortMenu: value "${value}" is not one of the options`);
  }
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger className={cn(styles.trigger, className)} data-tone={tone}>
        <span className={styles.lead}>{lead} </span>
        <strong className={styles.value}>{current.label}</strong>
        <ChevronDown aria-hidden className={styles.chevron} />
        <span className="sr-only"> ({label})</span>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          align={align}
          sideOffset={6}
          className={styles.menu}
          aria-label={label}
        >
          <Menu.RadioGroup
            value={value}
            onValueChange={(next) => onChange(next as T)}
          >
            {options.map((option) => (
              <Menu.RadioItem
                key={option.value}
                value={option.value}
                className={styles.item}
              >
                <span className={styles.check}>
                  <Menu.ItemIndicator>
                    <Check aria-hidden />
                  </Menu.ItemIndicator>
                </span>
                {option.label}
              </Menu.RadioItem>
            ))}
          </Menu.RadioGroup>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
