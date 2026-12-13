"use client";

import * as Menu from "@radix-ui/react-dropdown-menu";
import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { ActionPill } from "@/components/look/primitives";
import styles from "./downloads.module.css";

export type DownloadOption = {
  label: string;
  file: string;
  href: string;
  /** "XLSX, all sheets · 1.5 MB" */
  detail: ReactNode;
};

/** The "Download data" pill (the ActionPill of "Browse by budget
 * section") and the small menu of files it opens. Keyboard and ARIA come
 * from the Radix dropdown menu; each item is a plain download link. */
export function DownloadsButton({
  label,
  options,
  note,
}: {
  /** Accessible name of the menu. */
  label: string;
  options: DownloadOption[];
  /** A short line under the files. */
  note?: ReactNode;
}) {
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger asChild>
        <ActionPill
          variant="primary"
          icon={ChevronDown}
          className={styles.trigger}
        >
          Download data
        </ActionPill>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          align="start"
          sideOffset={6}
          className={styles.menu}
          aria-label={label}
        >
          {options.map(({ label, file, href, detail }) => (
            <Menu.Item key={file} asChild className={styles.item}>
              <a href={href} download={file}>
                <span className={styles.label}>{label}</span>
                <span className={styles.detail}>{detail}</span>
              </a>
            </Menu.Item>
          ))}
          {note && <p className={styles.note}>{note}</p>}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
