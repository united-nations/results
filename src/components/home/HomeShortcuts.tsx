import Link from "next/link";
import {
  ArrowRight,
  MapPinned,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import { SectionTitle } from "@/components/look";
import { beneficiaryIcon } from "@/components/look/beneficiary";
import type { HomeData } from "./home-data";
import { resultCount } from "./labels";
import styles from "./home.module.css";
import { srcAttrs } from "@/lib/sources/attrs";
import { HOME_COPY, HOME_DATA } from "./sources";

/** The default results view, filtered to one group of people. */
const forHref = (group: string) =>
  `/secretariat/results/?for=${encodeURIComponent(group)}`;

type Shortcut = {
  href: string;
  title: string;
  text: string;
  icon: LucideIcon;
  accent: string;
};

/** Direct ways into common questions, each a filtered results view with
 * the number of results behind it. (The big buttons above already lead to
 * deliverables, organizations and country teams.) */
export function HomeShortcuts({ data }: { data: HomeData }) {
  const { shortcuts, areas } = data;
  const peace = areas.find(
    (area) =>
      area.priority === "Maintenance of international peace and security",
  );
  if (!peace) throw new Error("Peace and security area is missing");
  const items: Shortcut[] = [
    {
      href: forHref(shortcuts.who),
      title: "Results for women and girls",
      text: `${resultCount(shortcuts.whoResults)} that serve women and girls`,
      icon: beneficiaryIcon(shortcuts.who),
      accent: "#c5192d",
    },
    {
      href: "/secretariat/results/?in=region%3AAfrica",
      title: "Results in Africa",
      text: `${resultCount(shortcuts.africaResults)} with work in African countries`,
      icon: MapPinned,
      accent: "#d77b1c",
    },
    {
      href: `/secretariat/results/?about=${peace.slug}`,
      title: peace.name,
      text: `${resultCount(peace.results)} in the priority area`,
      icon: ShieldCheck,
      accent: peace.color,
    },
    {
      href: forHref(shortcuts.youth.group),
      title: "Results for youth",
      text: `${resultCount(shortcuts.youth.results)} that serve young people`,
      icon: beneficiaryIcon(shortcuts.youth.group),
      accent: "#26bde2",
    },
    {
      href: forHref(shortcuts.vulnerable.group),
      title: "Results for refugees and other vulnerable groups",
      text: `${resultCount(shortcuts.vulnerable.results)} for refugees, minorities and other groups in vulnerable situations`,
      icon: beneficiaryIcon(shortcuts.vulnerable.group),
      accent: "#00689d",
    },
    {
      href: forHref(shortcuts.developing.group),
      title: "Results for developing countries",
      text: `${resultCount(shortcuts.developing.results)} for least developed, landlocked and small island developing countries, and others`,
      icon: beneficiaryIcon(shortcuts.developing.group),
      accent: "#dd1367",
    },
  ];
  return (
    <section aria-labelledby="home-shortcuts" className="mt-20 sm:mt-28">
      <div className={`${styles.band} px-5 py-8 sm:px-10 sm:py-12`}>
        <SectionTitle
          id="home-shortcuts"
          light=" a question"
          {...srcAttrs("repo", HOME_COPY)}
        >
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
                  <span
                    className="block text-lg leading-snug font-bold"
                    {...srcAttrs("repo", HOME_COPY)}
                  >
                    {title}
                  </span>
                  <span
                    className="mt-1 block text-sm leading-snug text-muted-foreground"
                    {...srcAttrs(
                      "data",
                      `${HOME_DATA} shortcuts (results filtered by beneficiary tag, place or area)`,
                      "Count from data; the words around it are repo copy.",
                    )}
                  >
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
