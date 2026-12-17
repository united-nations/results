"use client";

import type { SecretariatContext } from "@/lib/secretariat-context";
import { areaStyle } from "@/components/look";
import type { Story } from "./model";
import styles from "./stories.module.css";

/** Chapter dots in the left margin: one numbered dot per chapter in its
 * area colour; the current one grows and shows its number, names collapse to hover/focus labels at the first heading. */
export function StoryNav({
  stories,
  current,
  muted,
  expanded,
  visible,
  onJump,
  context,
}: {
  stories: Story[];
  current: string | null;
  /** Areas with no results in the list: their dots are faint. */
  muted?: Set<string>;
  expanded: boolean;
  visible: boolean;
  onJump: (id: string) => void;
  context: SecretariatContext;
}) {
  // No chapters on the page (the list by reach for one country).
  if (stories.length === 0) return null;
  return (
    <nav
      aria-label="Priority areas"
      className={styles.dots}
      data-expanded={expanded || undefined}
      style={{ opacity: visible ? 1 : 0 }}
      inert={!visible}
    >
      <ol className="flex flex-col items-center gap-1">
        {stories.map((story) => {
          const number = String(story.number).padStart(2, "0");
          return (
            <li key={story.id}>
              <a
                href={`#${story.id}`}
                aria-current={story.id === current ? "location" : undefined}
                aria-label={story.title}
                data-muted={muted?.has(story.id) ? "" : undefined}
                onClick={(event) => {
                  event.preventDefault();
                  onJump(story.id);
                }}
                className={`${styles.dotLink} focus-visible:outline-2 focus-visible:outline-ring`}
                style={areaStyle(story.name, context)}
              >
                <span aria-hidden="true" className={styles.dotMark}>
                  {number}
                </span>
                <span className={styles.dotLabel}>
                  <span
                    aria-hidden="true"
                    className="me-1.5 tabular-nums opacity-70"
                  >
                    {number}
                  </span>
                  {story.title}
                </span>
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
