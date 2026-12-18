"use client";

import { createContext, Suspense, type ReactNode } from "react";
import {
  PrototypeBar,
  useVariantSelection,
} from "@/components/prototype/PrototypeBar";
import styles from "./home.module.css";

const shapes = [
  {
    id: "circle",
    group: "hero",
    label: "circle version",
    description: "A rotating sphere of circular results.",
  },
  {
    id: "tile",
    group: "hero",
    label: "tile version",
    description: "A rounded square of miniature result cards.",
  },
  {
    id: "freeform",
    group: "hero",
    label: "freeform version",
    description: "Drifting result tiles in the nine priority colours.",
  },
] as const;
const treatments = [
  {
    id: "expand",
    label: "Expand",
    description:
      "The selected result grows in place. Move beyond its edge to select again.",
  },
  {
    id: "caption",
    label: "Fixed title",
    description:
      "The selected result grows slightly and the title changes below it.",
  },
  {
    id: "center",
    label: "Centre window",
    description:
      "Results surround a central window showing the selected result.",
  },
] as const;
type Shape = (typeof shapes)[number]["id"];
type Treatment = (typeof treatments)[number]["id"];
type HeroVersion = Shape | "row" | "classic";
export const defaultHeroVersion = "circle";
const chartDefault = { shape: defaultHeroVersion, mode: "expand" } as const;
export const ChartOptions = createContext<{ shape: Shape; mode: Treatment }>(
  chartDefault,
);
const layout: Record<HeroVersion, string> = {
  circle: styles.flow,
  tile: styles.flow,
  freeform: styles.flow,
  row: styles.heroRow,
  classic: styles.heroClassic,
};
const keepShape = ["view"];
const keepHover = ["hover"];
function HoverControls() {
  const { active, select } = useVariantSelection(
    treatments,
    "expand",
    keepShape,
    "hover",
  );
  return (
    <div
      role="radiogroup"
      aria-label="Hover"
      className="flex shrink-0 items-center gap-1"
    >
      <span className="me-1.5 text-xs text-white/50">Hover</span>
      {treatments.map((item) => (
        <button
          key={item.id}
          type="button"
          role="radio"
          aria-checked={active.id === item.id}
          title={item.description}
          onClick={() => select(item.id)}
          className="h-7 rounded-full px-3 text-xs whitespace-nowrap text-white/80 ring-1 ring-white/15 ring-inset hover:bg-white/10 aria-checked:bg-white aria-checked:font-semibold aria-checked:text-[#1b1a17]"
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
export function HomePrototypeBar() {
  return (
    <PrototypeBar
      options={shapes}
      groups={[{ id: "hero", label: "Graphic" }]}
      carry={keepHover}
      defaultId={defaultHeroVersion}
    >
      <Suspense fallback={null}>
        <HoverControls />
      </Suspense>
    </PrototypeBar>
  );
}

type HeroParts = {
  opening: ReactNode;
  previous: ReactNode;
  children: ReactNode;
};

function Grid({
  version,
  mode = "expand",
  opening,
  previous,
  children,
}: HeroParts & { version: HeroVersion; mode?: Treatment }) {
  return (
    <div className={layout[version]}>
      {version !== "classic" && version !== "row" ? (
        <ChartOptions.Provider value={{ shape: version, mode }}>
          {opening}
          {children}
        </ChartOptions.Provider>
      ) : (
        <div className={styles.hero}>
          {previous}
          {children}
        </div>
      )}
    </div>
  );
}
// Preserve older review links without adding them to the comparison bar.
const versions = [...shapes, { id: "classic" }, { id: "row" }] as const;
function Live(parts: HeroParts) {
  const { active: mode } = useVariantSelection(
    treatments,
    "expand",
    keepShape,
    "hover",
  );
  const { active } = useVariantSelection(versions, defaultHeroVersion);
  return <Grid mode={mode.id} version={active.id} {...parts} />;
}
export function HomeHeroGrid(parts: HeroParts) {
  return (
    <Suspense fallback={<Grid version={defaultHeroVersion} {...parts} />}>
      <Live {...parts} />
    </Suspense>
  );
}
