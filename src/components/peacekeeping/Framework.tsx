import type { Mission } from "@/lib/peacekeeping";

export function componentTitle(c: Mission["components"][number]) {
  const name = c.name.charAt(0).toUpperCase() + c.name.slice(1);
  return c.number ? `Component ${c.number}: ${name}` : name;
}
