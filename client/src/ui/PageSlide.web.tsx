import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { StyleSheet, View, type ViewInstance } from "react-native";
import { isRtl } from "@/i18n";

type Props = {
  /** False for home, which other pages slide over and away from. */
  slides: boolean;
  children: ReactNode;
};

const TIMING: KeyframeAnimationOptions = { duration: 400, easing: "cubic-bezier(0.32, 0.72, 0, 1)" };
/** How far the page underneath moves, as on a phone. */
const UNDER = 30;

/** A page React has just taken away. If another page came in its place it stays under that one; if not, it slides out. */
let leaving: { screen: HTMLElement; container: HTMLElement } | null = null;
/** When the browser last showed a move back or forward itself, like the swipe from the edge of an iPhone. */
let browserMovedAt = -Infinity;

if (typeof window !== "undefined") {
  window.addEventListener("popstate", (event) => {
    if ((event as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition) browserMovedAt = performance.now();
  }, { capture: true });
}

function still() {
  return performance.now() - browserMovedAt < 500 || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Pages come in from the side the reader's text ends on, like the app's. */
const side = () => (isRtl() ? -1 : 1);

function move(element: HTMLElement, from: number, to: number) {
  return element.animate([{ transform: `translateX(${from}%)` }, { transform: `translateX(${to}%)` }], TIMING);
}

/** The navigator's own box around a page: it fills the window, and is hidden while another page is in front. */
function screenOf(page: HTMLElement) {
  let element = page.parentElement;
  while (element && getComputedStyle(element).position !== "absolute") element = element.parentElement;
  return element;
}

/**
 * The browser's navigator swaps pages in one step. This slides them as the phone apps do: a new page comes in over
 * the old one, and going back slides it away again.
 */
export function PageSlide({ slides, children }: Props) {
  const page = useRef<ViewInstance>(null);

  useLayoutEffect(() => {
    if (!slides) return;
    const screen = page.current ? screenOf(page.current as unknown as HTMLElement) : null;
    const container = screen?.parentElement;
    if (!screen || !container) return;
    const stopEntering = slideIn(screen, container);
    return () => {
      stopEntering();
      const mine = { screen, container };
      leaving = mine;
      // Runs once React is done with the page and has taken it out, and before the browser paints.
      queueMicrotask(() => {
        if (leaving !== mine) return;
        leaving = null;
        slideOut(screen, container);
      });
    };
  }, [slides]);

  // The first tap should slide in a page that is already there, not wait for its script.
  useEffect(() => {
    void Promise.all([import("@/app/create-table"), import("@/app/join-table")]).catch(() => undefined);
  }, []);

  return <View ref={page} style={styles.page}>{children}</View>;
}

function slideIn(screen: HTMLElement, container: HTMLElement) {
  const replaced = leaving?.container === container ? leaving.screen : null;
  leaving = null;
  const under = replaced ?? (screen.previousElementSibling as HTMLElement | null);
  // The first page of a visit has nothing to slide over.
  if (!under || still()) return () => undefined;
  if (replaced) container.insertBefore(replaced, screen);
  const shown = under.style.display;
  under.style.display = "flex";
  const moves = [move(screen, 100 * side(), 0), move(under, 0, -UNDER * side())];
  let running = true;
  const stop = () => {
    if (!running) return false;
    running = false;
    moves.forEach((animation) => animation.cancel());
    if (replaced) replaced.remove();
    return true;
  };
  moves[0].onfinish = () => {
    // Hidden again only while this page is still in front of it: after a quick step back it is the page being shown.
    if (stop() && !replaced) under.style.display = shown;
  };
  return () => void stop();
}

function slideOut(screen: HTMLElement, container: HTMLElement) {
  if (still()) return;
  const back = [...container.children].reverse().find((element) => getComputedStyle(element).display !== "none") as HTMLElement | undefined;
  screen.style.pointerEvents = "none";
  screen.setAttribute("aria-hidden", "true");
  container.appendChild(screen);
  const out = move(screen, 0, 100 * side());
  if (back) move(back, -UNDER * side(), 0);
  out.onfinish = () => screen.remove();
  out.oncancel = () => screen.remove();
}

const styles = StyleSheet.create({ page: { flex: 1 } });
