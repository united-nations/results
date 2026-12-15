"use client";

import { Suspense, type ReactNode } from "react";
import {
  PrototypeBar,
  useVariantSelection,
} from "@/components/prototype/PrototypeBar";
import styles from "./home.module.css";

/** Versions of the home hero (?view=; plan of 15 Dec 2026, §2.6). "In a
 * row" (default, and the only version of the public profile): the three
 * figures in one row above the two calls to action (5 of 12 columns), the
 * mosaic beside them (7 of 12, never wider than in "Classic"). "Classic":
 * the figures in a column (4 of 12) and the mosaic in 8 of 12. */
export type HeroVersion = "row" | "classic";

const versions: {
  id: HeroVersion;
  group: "hero";
  label: string;
  description: string;
}[] = [
  {
    id: "row",
    group: "hero",
    label: "Figures in a row",
    description:
      "The three figures in one row above the two calls to action; the photo mosaic beside them, a little smaller.",
  },
  {
    id: "classic",
    group: "hero",
    label: "Classic",
    description:
      "The three figures in a column above the two calls to action; the photo mosaic beside them.",
  },
];

const groups = [{ id: "hero", label: "Hero:" }] as const;

export const defaultHeroVersion: HeroVersion = "row";

const layout: Record<HeroVersion, string> = {
  row: styles.heroRow,
  classic: styles.heroClassic,
};

export function HomePrototypeBar() {
  return (
    <PrototypeBar
      options={versions}
      groups={groups}
      defaultId={defaultHeroVersion}
    />
  );
}

function Grid({
  version,
  children,
}: {
  version: HeroVersion;
  children: ReactNode;
}) {
  return <div className={`${styles.hero} ${layout[version]}`}>{children}</div>;
}

function Live({ children }: { children: ReactNode }) {
  const { active } = useVariantSelection(versions, defaultHeroVersion);
  return <Grid version={active.id}>{children}</Grid>;
}

/** The hero grid in the version of the URL (the default while the URL is
 * not read yet: prerendering and hydration). The content is rendered once
 * on the server; the version only sets the layout classes. */
export function HomeHeroGrid({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<Grid version={defaultHeroVersion}>{children}</Grid>}>
      <Live>{children}</Live>
    </Suspense>
  );
}
