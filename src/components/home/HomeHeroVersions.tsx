"use client";

import { Suspense, type ReactNode } from "react";
import {
  PrototypeBar,
  useVariantSelection,
} from "@/components/prototype/PrototypeBar";
import styles from "./home.module.css";

/** Versions of the home hero (?view=; owner, 16 Dec 2026). "Classic"
 * is the default and the only version of the public profile (owner, 16 Dec
 * 2026). "Figures on top": the three
 * figures in a row with the two calls to action on their right, as in the
 * UN system band, and the photo mosaic in full width under them. "Classic":
 * the figures in a column with the calls to action under them (4 of 12
 * columns) and the mosaic beside them (8 of 12). */
export type HeroVersion = "row" | "classic";

const versions: {
  id: HeroVersion;
  group: "hero";
  label: string;
  description: string;
}[] = [
  {
    id: "classic",
    group: "hero",
    label: "Classic",
    description:
      "The three figures in a column, the two calls to action under them, the photo mosaic on their right.",
  },
  {
    id: "row",
    group: "hero",
    label: "Figures on top",
    description:
      "The three figures in a row with the two calls to action on their right; the photo mosaic under them, full width.",
  },
];

const groups = [{ id: "hero", label: "Hero:" }] as const;

export const defaultHeroVersion: HeroVersion = "classic";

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
