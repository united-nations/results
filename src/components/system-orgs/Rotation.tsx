"use client";

/* Card version "live" (?orgcard=live, "Rotating results"): the cards in
 * view change their result one at a time. One page-level clock steps the
 * ready card that has waited longest; so only one card changes at a time,
 * every 1.5–3 s, and each card every 10 s or more (never within 8 s of
 * its last change or of coming into view). A card does not change while
 * the pointer is on it, while focus is in it, after a reader pressed its
 * ‹ › buttons (APG: a carousel stops after a user step), or while it is
 * out of view. Nothing changes while the tab is hidden, while the
 * organization panel is open, after "Pause", or under
 * prefers-reduced-motion (then the cards are "Browse results"). The live
 * region of a card speaks only after a button press. */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { Pause, Play } from "lucide-react";
import styles from "./orgs.module.css";

/** Each card changes at most this often (also after it comes into view). */
export const cardGapMs = 8000;
/** The page aims at one full round of the visible cards in this time. */
const roundMs = 10000;
/** Time between two changes on the page (one card per step). */
export const stepMs = (visible: number) =>
  Math.min(3000, Math.max(1500, roundMs / Math.max(1, visible)));
/** After "Play" (or the panel closes), the first change comes this soon. */
const resumeMs = 1500;

/** The state of a card carousel: the current slide, the slide that is
 * leaving (null before the first step, so nothing moves on load), the
 * direction ("next": the old text leaves to the left and the new one
 * comes in from the right; "prev": the reverse) and who made the step ("auto": the
 * clock, a calm 550 ms; "user": a ‹ › press, a short 250 ms). */
export type SlideState = {
  index: number;
  from: number | null;
  dir: "next" | "prev";
  by: "auto" | "user";
};
export const firstSlide: SlideState = {
  index: 0,
  from: null,
  dir: "next",
  by: "user",
};
/** One step of `count` slides (wraps around). */
export function slideStep(
  state: SlideState,
  step: 1 | -1,
  count: number,
  by: SlideState["by"],
): SlideState {
  return {
    index: (state.index + step + count) % count,
    from: state.index,
    dir: step > 0 ? "next" : "prev",
    by,
  };
}

type Card = {
  /** No pointer on it, no focus in it, not stopped by a reader. */
  ready: () => boolean;
  advance: () => void;
  /** In view (set by the shared IntersectionObserver). */
  inView: boolean;
  last: number;
};

/** The card to change now: the card in view and ready that has waited
 * longest, and at least `cardGapMs`; else null. */
export function nextCard<
  T extends { ready: () => boolean; inView: boolean; last: number },
>(cards: Iterable<T>, now: number): T | null {
  let pick: T | null = null;
  for (const card of cards)
    if (
      card.inView &&
      card.ready() &&
      now - card.last >= cardGapMs &&
      (!pick || card.last < pick.last)
    )
      pick = card;
  return pick;
}

type Register = (card: Card, element: Element) => () => void;

/* Two contexts: `register` never changes (so a Pause/Play toggle does
 * not re-register the cards), `running` does. */
const RegisterContext = createContext<Register | null>(null);
const RunningContext = createContext(false);

const reducedMotion = "(prefers-reduced-motion: reduce)";
const subscribeMotion = (callback: () => void) => {
  const query = window.matchMedia(reducedMotion);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
};
/** True when the reader asks for reduced motion (true on the server, so
 * nothing moves before the page knows). For the clock only: the Pause bar
 * is hidden by CSS, so it never shifts the page. */
function useReducedMotion() {
  return useSyncExternalStore(
    subscribeMotion,
    () => window.matchMedia(reducedMotion).matches,
    () => true,
  );
}

/** The clock, one shared IntersectionObserver, and the page-level
 * Pause/Play button (WCAG 2.2.2). The button sits after the cards and
 * sticks to the bottom of the window while the cards scroll by, so it is
 * always near the cards. `held`: the organization panel is open. */
export function RotationProvider({
  held,
  children,
}: {
  held: boolean;
  children: ReactNode;
}) {
  const reduced = useReducedMotion();
  const [paused, setPaused] = useState(false);
  const [count, setCount] = useState(0);
  const cards = useRef(new Map<Element, Card>());
  const observer = useRef<IntersectionObserver | null>(null);
  const running = !paused && !reduced && !held;

  const register = useCallback<Register>((card, element) => {
    observer.current ??= new IntersectionObserver(
      (entries) => {
        const now = Date.now();
        for (const entry of entries) {
          const item = cards.current.get(entry.target);
          if (!item) continue;
          // A card that comes into view shows its result for a while.
          if (entry.isIntersecting && !item.inView) item.last = now;
          item.inView = entry.isIntersecting;
        }
      },
      { threshold: 0.6 },
    );
    cards.current.set(element, card);
    observer.current.observe(element);
    setCount((value) => value + 1);
    return () => {
      observer.current?.unobserve(element);
      cards.current.delete(element);
      setCount((value) => value - 1);
    };
  }, []);

  useEffect(
    () => () => {
      observer.current?.disconnect();
      observer.current = null;
    },
    [],
  );

  useEffect(() => {
    if (!running) return;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const all = [...cards.current.values()];
      if (!document.hidden) {
        const card = nextCard(all, Date.now());
        if (card) {
          card.last = Date.now();
          card.advance();
        }
      }
      timer = setTimeout(
        tick,
        stepMs(all.filter((card) => card.inView).length),
      );
    };
    timer = setTimeout(tick, resumeMs);
    return () => clearTimeout(timer);
  }, [running]);

  return (
    <RegisterContext.Provider value={register}>
      <RunningContext.Provider value={running}>
        {children}
        {count > 0 && (
          <div className={styles.rotationBar}>
            <button
              type="button"
              className={styles.rotationButton}
              onClick={() => setPaused((value) => !value)}
            >
              {paused ? (
                <Play aria-hidden className={styles.rotationIcon} />
              ) : (
                <Pause aria-hidden className={styles.rotationIcon} />
              )}
              {paused ? "Play rotating results" : "Pause rotating results"}
            </button>
          </div>
        )}
      </RunningContext.Provider>
    </RegisterContext.Provider>
  );
}

/** A card's part in the rotation (`enabled`: version "live" and more than
 * one result). Put `cardProps` on the whole card (<article>): hover and
 * focus anywhere on it (title, text, pills) hold it. `advance` steps to
 * the next result; call `stop()` after a reader's own step. `rotating`:
 * this card may change by itself now (its live region is then off). */
export function useRotatingCard(enabled: boolean, advance: () => void) {
  const register = useContext(RegisterContext);
  const running = useContext(RunningContext);
  if (enabled && !register)
    throw new Error("useRotatingCard needs a RotationProvider (live cards)");
  const card = useRef<HTMLElement>(null);
  const hover = useRef(false);
  const focus = useRef(false);
  const stopped = useRef(false);
  const [held, setHeld] = useState(false);
  const step = useRef(advance);
  useEffect(() => {
    step.current = advance;
  });

  useEffect(() => {
    if (!enabled || !register) return;
    const element = card.current;
    if (!element) throw new Error("Rotating card: element not rendered");
    return register(
      {
        ready: () => !hover.current && !focus.current && !stopped.current,
        advance: () => step.current(),
        inView: false,
        last: Date.now(),
      },
      element,
    );
  }, [enabled, register]);

  return {
    rotating: enabled && running && !held,
    stop: () => {
      stopped.current = true;
      setHeld(true);
    },
    cardProps: {
      ref: card,
      onPointerEnter: () => {
        hover.current = true;
      },
      onPointerLeave: () => {
        hover.current = false;
      },
      onFocus: () => {
        focus.current = true;
        setHeld(true);
      },
      onBlur: (event: React.FocusEvent<HTMLElement>) => {
        if (event.currentTarget.contains(event.relatedTarget as Node | null))
          return;
        focus.current = false;
        setHeld(stopped.current);
      },
    },
  };
}
