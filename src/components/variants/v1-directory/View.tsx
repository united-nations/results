"use client";

// "Directory" stage (16 Nov), restored from commit ac809b6.
import type { VariantProps } from "../types";
import type { DirectoryData } from "./data";
import { PriorityDirectory } from "./PriorityDirectory";

export default function View({ data }: VariantProps) {
  const { groups } = data as DirectoryData;
  return <PriorityDirectory groups={groups} />;
}
