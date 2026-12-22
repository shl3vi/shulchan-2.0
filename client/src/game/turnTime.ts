import type { TableSnapshot } from "./types";

/** The running turn clock, as a screen draws it. */
export type RunningClock = {
  leftMs: number;
  /** Changes with every snapshot, so a clock drawn with it as its key starts again from what the server says. */
  stamp: string;
};

/** Time left as the server saw it, so a wrong phone clock does not matter. Null when no clock is running. */
export function runningClock(state: TableSnapshot | null): RunningClock | null {
  const deadline = state?.status.turnDeadline;
  if (deadline == null || state?.serverNow == null) return null;
  return { leftMs: Math.max(0, deadline - state.serverNow), stamp: `${deadline}:${state.serverNow}` };
}

/** The turn lengths the admin steps through, one tap at a time. 0 is no clock. Poker has its own, shorter ones. */
export const TURN_SECONDS_CHOICES = [30, 60, 90, 120, 180, 300, 0];

export function nextTurnTime(current: number) {
  const at = TURN_SECONDS_CHOICES.indexOf(current);
  return TURN_SECONDS_CHOICES[(at + 1) % TURN_SECONDS_CHOICES.length]!;
}
