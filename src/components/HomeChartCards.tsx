import { readFile } from "node:fs/promises";
import path from "node:path";
import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { typography } from "@un-eosg/ui/typography";
import { buttonVariants } from "@un-eosg/ui/components/button";
import { cn } from "@/lib/utils";
import { budgetEntities } from "@/lib/programme-budget";
import { indexedBudgetResults } from "@/lib/budget-result-index";
import { priorityAreaColors } from "@/lib/priority-area-colors";
import organizations from "../../data/system-entities.json";
import frameworks from "../../public/data/uninfo/plans/manifest.json";

type Tile = { label: string; value: number; color: string };
type Deliverables = {
  records: { category: string; categoryCode: string }[];
};
type World = {
  features: {
    properties: { ISO3: string };
    geometry:
      | { type: "Polygon"; coordinates: number[][][] }
      | { type: "MultiPolygon"; coordinates: number[][][][] };
  }[];
};

const blue = "var(--color-un-blue)";
const shades = [
  "var(--color-un-blue)",
  "var(--color-un-blue-shade)",
  "var(--color-faded-jade)",
  "var(--color-trout)",
  "var(--color-smoky)",
  "var(--color-shuttle-gray)",
];

/** Proportional partitions; all counts are calculated on the server at build time. */
function Mosaic({
  tiles,
  x = 0,
  y = 0,
  width = 180,
  height = 120,
}: {
  tiles: Tile[];
  x?: number;
  y?: number;
  width?: number;
  height?: number;
}): ReactNode {
  if (!tiles.length) return null;
  if (tiles.length === 1)
    return (
      <rect
        x={x + 1}
        y={y + 1}
        width={Math.max(0, width - 2)}
        height={Math.max(0, height - 2)}
        fill={tiles[0].color}
      />
    );
  const total = tiles.reduce((sum, tile) => sum + tile.value, 0);
  let split = 1;
  let subtotal = tiles[0].value;
  while (split < tiles.length - 1 && subtotal < total / 2) {
    subtotal += tiles[split].value;
    split++;
  }
  const fraction = subtotal / total;
  const horizontal = width >= height;
  return (
    <>
      <Mosaic
        tiles={tiles.slice(0, split)}
        x={x}
        y={y}
        width={horizontal ? width * fraction : width}
        height={horizontal ? height : height * fraction}
      />
      <Mosaic
        tiles={tiles.slice(split)}
        x={horizontal ? x + width * fraction : x}
        y={horizontal ? y : y + height * fraction}
        width={horizontal ? width * (1 - fraction) : width}
        height={horizontal ? height : height * (1 - fraction)}
      />
    </>
  );
}

function MiniBars({ tiles }: { tiles: Tile[] }) {
  const maximum = Math.max(...tiles.map((tile) => tile.value));
  const row = 120 / tiles.length;
  return (
    <svg viewBox="0 0 180 120" className="w-full">
      {tiles.map((tile, index) => (
        <g key={tile.label}>
          <rect
            x="0"
            y={index * row + 3}
            width="180"
            height={row - 6}
            fill="var(--color-un-blue-tint-50)"
          />
          <rect
            x="0"
            y={index * row + 3}
            width={(tile.value / maximum) * 180}
            height={row - 6}
            fill={tile.color}
          />
        </g>
      ))}
    </svg>
  );
}

// Small, static coverage preview: no chart runtime or GeoJSON fetch in the browser.
function MiniMap({ world }: { world: World }) {
  const countries = new Set(Object.keys(frameworks.countries));
  const ringPath = (ring: number[][]) => {
    const stride = Math.max(1, Math.floor(ring.length / 45));
    return (
      ring
        .filter((_, index) => index % stride === 0)
        .map(
          ([longitude, latitude], index) =>
            `${index ? "L" : "M"}${(((longitude + 180) / 360) * 240).toFixed(1)},${(((85 - latitude) / 145) * 120).toFixed(1)}`,
        )
        .join("") + "Z"
    );
  };
  return (
    <svg viewBox="0 0 240 120" className="w-full overflow-hidden">
      {world.features
        .filter((feature) => feature.properties.ISO3 !== "ATA")
        .map((feature, index) => {
          const polygons =
            feature.geometry.type === "Polygon"
              ? [feature.geometry.coordinates]
              : feature.geometry.coordinates;
          return (
            <path
              key={index}
              d={polygons
                .map((polygon) => polygon.map(ringPath).join(""))
                .join("")}
              fill={
                countries.has(feature.properties.ISO3)
                  ? blue
                  : "var(--color-neutral-control)"
              }
              stroke="var(--background)"
              strokeWidth="0.3"
              fillRule="evenodd"
            />
          );
        })}
    </svg>
  );
}

/** Small chart previews and clear calls to action for each results destination. */
export async function HomeChartCards({
  section,
}: {
  section: "secretariat" | "system";
}) {
  let cards: {
    href: string;
    title: string;
    description: string;
    action: string;
    preview: ReactNode;
  }[];
  if (section === "secretariat") {
    const deliverables: Deliverables = JSON.parse(
      await readFile(
        path.join(
          process.cwd(),
          "public/data/secretariat-deliverables-2027.json",
        ),
        "utf8",
      ),
    );
    const priorities = Object.entries({
      ...priorityAreaColors,
      Other: "var(--color-neutral-control)",
    })
      .map(([label, color]) => ({
        label,
        color,
        value: budgetEntities
          .filter((entity) => (entity.mainPriority ?? "Other") === label)
          .reduce(
            (sum, entity) =>
              sum + (indexedBudgetResults.get(entity.id)?.length ?? 0),
            0,
          ),
      }))
      .filter((tile) => tile.value > 0);
    const categories = [
      ...Map.groupBy(deliverables.records, (item) => item.categoryCode),
    ]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, records], index) => ({
        label: records[0].category,
        value: records.length,
        color: shades[index % shades.length],
      }));
    cards = [
      {
        href: "/secretariat/results",
        title: "Results",
        description:
          "Explore achievements and planned results by priority area, programme and beneficiary.",
        action: "Explore results",
        preview: (
          <svg viewBox="0 0 180 120" className="w-full">
            <Mosaic tiles={priorities} />
          </svg>
        ),
      },
      {
        href: "/secretariat/deliverables",
        title: "Deliverables",
        description:
          "Browse reports, meetings, training and other outputs, with planned and reported quantities.",
        action: "Explore deliverables",
        preview: <MiniBars tiles={categories} />,
      },
    ];
  } else {
    const world: World = JSON.parse(
      await readFile(
        path.join(process.cwd(), "public/data/world-map.geojson"),
        "utf8",
      ),
    );
    const groups = [
      ...Map.groupBy(organizations.entities, (entity) => entity.category),
    ].map(([label, entities], index) => ({
      label,
      value: entities.length,
      color: shades[index % shades.length],
    }));
    cards = [
      {
        href: "/system/organizations",
        title: "Results by organization",
        description:
          "Find UN organizations, their strategic plans and results frameworks. Browse by SDG, function or System Chart.",
        action: "Explore organizations",
        preview: <MiniBars tiles={groups} />,
      },
      {
        href: "/system/country-teams",
        title: "Country-team results frameworks",
        description:
          "Explore country priorities, outcomes and outputs, and reported indicators from UN INFO.",
        action: "Explore frameworks",
        preview: <MiniMap world={world} />,
      },
    ];
  }
  return (
    <ul className="grid gap-3 md:row-span-2 md:grid-rows-subgrid">
      {cards.map((card) => (
        <li key={card.href} className="flex min-w-0">
          <Link
            href={card.href}
            className="group flex w-full overflow-hidden border bg-background transition-colors hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-un-blue"
          >
            <div
              aria-hidden="true"
              className="flex w-1/3 shrink-0 items-center overflow-hidden border-r bg-accent/30 p-2 [&>svg]:opacity-60 [&>svg]:saturate-50 [&>svg]:transition-[opacity,filter] group-hover:[&>svg]:opacity-100 group-hover:[&>svg]:saturate-100 group-focus-visible:[&>svg]:opacity-100 group-focus-visible:[&>svg]:saturate-100"
            >
              {card.preview}
            </div>
            <div className="flex min-w-0 flex-1 flex-col p-3 sm:p-4">
              <h3
                className={`${typography.subTitle} group-hover:text-un-blue-text`}
              >
                {card.title}
              </h3>
              <p className={`${typography.body} mt-2 text-muted-foreground`}>
                {card.description}
              </p>
              <div className="mt-auto pt-4">
                <span
                  className={cn(
                    buttonVariants({ size: "sm" }),
                    "h-auto min-h-9 max-w-full justify-start py-2 text-start whitespace-normal",
                  )}
                >
                  {card.action}
                  <ArrowRight aria-hidden="true" className="size-4" />
                </span>
              </div>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
