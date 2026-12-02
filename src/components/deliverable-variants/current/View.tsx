"use client";

import { SecretariatDeliverables } from "@/components/SecretariatDeliverables";
import type { DeliverableViewProps } from "../types";

/** Categories and output types, with every line as a card. */
export default function View({ context }: DeliverableViewProps) {
  return <SecretariatDeliverables context={context} />;
}
