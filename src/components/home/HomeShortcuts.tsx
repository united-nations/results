import Link from "next/link";
import {
  ArrowRight,
  Building2,
  ClipboardList,
  Globe2,
  MapPinned,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import { SectionTitle } from "@/components/look";
import { beneficiaryIcon } from "@/components/look/beneficiary";
import type { HomeData } from "./home-data";
import { deliverablesText, resultSplit } from "./labels";
import styles from "./home.module.css";

type Shortcut = {
  href: string;
  title: string;
  text: string;
  icon: LucideIcon;
  accent: string;
};

/** Direct ways into common questions, each with what is behind it. */
export function HomeShortcuts({ data }: { data: HomeData }) {
  const { shortcuts, secretariat, system, areas, edition } = data;
  const peace = areas.find(
    (area) =>
      area.priority === "Maintenance of international peace and security",
  );
  if (!peace) throw new Error("Peace and security area is missing");
  const items: Shortcut[] = [
    {
      href: `/secretariat/results/?view=n5-finder&for=${encodeURIComponent(shortcuts.who)}`,
      title: "Results for women and girls",
      text: resultSplit(shortcuts.whoResults, edition),
      icon: beneficiaryIcon(shortcuts.who),
      accent: "#c5192d",
    },
    {
      href: "/secretariat/results/?view=n5-finder&in=region%3AAfrica",
      title: "Results in Africa",
      text: resultSplit(shortcuts.africaResults, edition),
      icon: MapPinned,
      accent: "#d77b1c",
    },
    {
      href: `/secretariat/results/?view=n6-stories&about=${peace.slug}`,
      title: peace.name,
      text: resultSplit(
        { all: peace.results, achieved: peace.achieved },
        edition,
      ),
      icon: ShieldCheck,
      accent: peace.color,
    },
    {
      href: "/secretariat/deliverables",
      title: "Deliverables",
      text: deliverablesText(secretariat.deliverables),
      icon: ClipboardList,
      accent: "#15827f",
    },
    {
      href: "/system/",
      title: "Organizations by Goal",
      text: `${system.organizations} UN organizations: money by goal, with links to plans`,
      icon: Building2,
      accent: "#19486a",
    },
    {
      href: "/system/country-teams",
      title: "Country teams",
      text: `${system.countryTeams.plans} plans of UN country teams in ${system.countryTeams.countries} countries and territories`,
      icon: Globe2,
      accent: "#4c9f38",
    },
  ];
  return (
    <section aria-labelledby="home-shortcuts" className="mt-20 sm:mt-28">
      <div className={`${styles.band} px-5 py-8 sm:px-10 sm:py-12`}>
        <SectionTitle id="home-shortcuts" light=" a question">
          Start with
        </SectionTitle>
        <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4">
          {items.map(({ href, title, text, icon: Icon, accent }) => (
            <li key={href} className="grid">
              <Link
                href={href}
                className={`${styles.card} ${styles.lift} ${styles.shortcut} flex items-start gap-4 p-5`}
                style={{ "--accent": accent } as React.CSSProperties}
              >
                <span className={styles.shortcutIcon} aria-hidden>
                  <Icon />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-lg leading-snug font-bold">
                    {title}
                  </span>
                  <span className="mt-1 block text-sm leading-snug text-muted-foreground">
                    {text}
                  </span>
                </span>
                <ArrowRight aria-hidden className={styles.shortcutArrow} />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
