import Link from "next/link";
import { SecondaryHeader } from "@un-eosg/ui/components/secondary-header";

export function SectionNavigation({
  items,
  label,
  activeHref,
}: {
  items: readonly { href: string; label: string }[];
  label: string;
  activeHref: string;
}) {
  return (
    <SecondaryHeader
      items={items}
      label={label}
      activeHref={activeHref}
      className="static mt-6 bg-transparent backdrop-blur-none"
      containerClassName="p-0 max-sm:flex-wrap max-sm:[&_a]:whitespace-normal"
      renderLink={(props) => <Link {...props} />}
    />
  );
}
