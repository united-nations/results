import { typography } from "@un-eosg/ui/typography";

export const secretariatActionBox = `${typography.caption} inline-flex h-7 w-28 shrink-0 items-center gap-2 rounded border border-un-blue/20 bg-un-blue/10 px-2 py-1 font-normal text-un-blue-text tabular-nums hover:bg-un-blue/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring`;

/** Same box, but it grows with its text instead of truncating. */
export const secretariatActionBoxFluid = secretariatActionBox.replace(
  " w-28 ",
  " w-auto min-w-28 ",
);
