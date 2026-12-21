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
    description: "Drifting result tiles in the nine area colours.",
  },
] as const;
type Shape = (typeof shapes)[number]["id"];
type HeroVersion = Shape | "row" | "classic";
export const defaultHeroVersion = "circle";
/** The shape of the home graphic. On hover the result grows in place
 * ("Expand"; the other hover versions were removed, owner, 21 Dec 2026). */
export const ChartOptions = createContext<{ shape: Shape }>({
  shape: defaultHeroVersion,
});
const layout: Record<HeroVersion, string> = {
  circle: styles.flow,
  tile: styles.flow,
  freeform: styles.flow,
  row: styles.heroRow,
  classic: styles.heroClassic,
};
export function HomePrototypeBar() {
  return (
    <PrototypeBar
      options={shapes}
      groups={[{ id: "hero", label: "Graphic" }]}
      defaultId={defaultHeroVersion}
    />
  );
}

type HeroParts = {
  opening: ReactNode;
  previous: ReactNode;
  children: ReactNode;
};

function Grid({
  version,
  opening,
  previous,
  children,
}: HeroParts & { version: HeroVersion }) {
  return (
    <div className={layout[version]}>
      {version !== "classic" && version !== "row" ? (
        <ChartOptions.Provider value={{ shape: version }}>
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
  const { active } = useVariantSelection(versions, defaultHeroVersion);
  return <Grid version={active.id} {...parts} />;
}
export function HomeHeroGrid(parts: HeroParts) {
  return (
    <Suspense fallback={<Grid version={defaultHeroVersion} {...parts} />}>
      <Live {...parts} />
    </Suspense>
  );
}
