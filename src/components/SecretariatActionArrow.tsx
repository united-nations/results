import { ArrowRight, ArrowUpRight } from "lucide-react";

export function SecretariatActionArrow({
  direction = "up-right",
}: {
  direction?: "up-right" | "right";
}) {
  const Icon = direction === "right" ? ArrowRight : ArrowUpRight;
  return (
    <span
      aria-hidden="true"
      className="inline-flex size-4 shrink-0 items-center justify-center rounded-full bg-un-blue-shade text-un-white"
    >
      <Icon className="size-3" />
    </span>
  );
}
