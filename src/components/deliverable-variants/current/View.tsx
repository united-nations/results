"use client";

import { SecretariatDeliverables } from "@/components/SecretariatDeliverables";
import type { DeliverableViewProps } from "../types";

/** The deliverables page on main before this prototype round. */
export default function View({ budget, mandates }: DeliverableViewProps) {
  return <SecretariatDeliverables budget={budget} mandates={mandates} />;
}
