"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { ReachPlace } from "./world";

const PlaceContext = createContext<ReachPlace>(null);

/** The country of the place filter, for the reach badge of the cards
 * inside ("Argentina + 4 others"). */
export function ReachPlaceProvider({
  place,
  children,
}: {
  place: ReachPlace;
  children: ReactNode;
}) {
  return (
    <PlaceContext.Provider value={place}>{children}</PlaceContext.Provider>
  );
}

export function useReachPlace() {
  return useContext(PlaceContext);
}
