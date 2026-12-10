/** The state of a card carousel (version "Browse results"): the current
 * slide, the slide that is leaving (null before the first step, so
 * nothing moves on load) and the direction ("next": the old text leaves
 * to the left and the new one comes in from the right; "prev": the
 * reverse). */
export type SlideState = {
  index: number;
  from: number | null;
  dir: "next" | "prev";
};

export const firstSlide: SlideState = { index: 0, from: null, dir: "next" };

/** One step of `count` slides (wraps around). */
export function slideStep(
  state: SlideState,
  step: 1 | -1,
  count: number,
): SlideState {
  return {
    index: (state.index + step + count) % count,
    from: state.index,
    dir: step > 0 ? "next" : "prev",
  };
}
