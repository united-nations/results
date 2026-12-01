import { ExternalLink } from "@un-eosg/ui/components/external-link";
import type { MandateScope } from "@/lib/secretariat-mandates";
import {
  secretariatActionBox,
  secretariatActionBoxFluid,
} from "@/lib/secretariat-action-box";
import { SecretariatActionArrow } from "@/components/SecretariatActionArrow";

export function SecretariatMandateCount({
  scopes,
  unmatched = false,
  fallbackHref,
  fluid = false,
}: {
  scopes: MandateScope[];
  unmatched?: boolean;
  fallbackHref: string;
  /** Grow with the text instead of truncating at a fixed width. */
  fluid?: boolean;
}) {
  const single = scopes.length === 1 && !unmatched ? scopes[0] : null;
  const label = single
    ? `${single.count.toLocaleString("en")} ${single.count === 1 ? "mandate" : "mandates"}`
    : "Mandates";
  return (
    <ExternalLink
      href={single?.href ?? fallbackHref}
      className={fluid ? secretariatActionBoxFluid : secretariatActionBox}
    >
      <span
        className={`min-w-0 flex-1 text-right ${fluid ? "whitespace-nowrap" : "truncate"}`}
      >
        {label}
      </span>
      <SecretariatActionArrow />
    </ExternalLink>
  );
}
