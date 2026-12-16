import type { PokerView, RebuyRule } from "./view";

/** The turn lengths the admin steps through, one tap at a time. */
const TURN_SECONDS_CHOICES = [15, 20, 30, 45, 60, 90, 120];

export function nextTurnSeconds(current: number) {
  return TURN_SECONDS_CHOICES.find((seconds) => seconds > current) ?? TURN_SECONDS_CHOICES[0]!;
}

/** Small blinds the admin steps through with − and +. */
const SMALL_BLIND_STEPS = [1, 2, 3, 5, 10, 15, 20, 25, 50, 75, 100, 150, 200, 250, 500, 750, 1000, 1500, 2000, 2500, 5000, 10000];

export function stepBlind(current: number, direction: -1 | 1) {
  if (direction > 0) return SMALL_BLIND_STEPS.find((value) => value > current) ?? current;
  return [...SMALL_BLIND_STEPS].reverse().find((value) => value < current) ?? current;
}

/** The rebuy rules in the order the admin cycles through them. */
export const REBUY_RULES: RebuyRule[] = ["any", "busted", "off"];

export function nextRebuyRule(rule: RebuyRule) {
  return REBUY_RULES[(REBUY_RULES.indexOf(rule) + 1) % REBUY_RULES.length]!;
}

/** Whether this player may buy more chips now under the table's rule. */
export function mayRebuy(game: PokerView | null, youId: string | undefined) {
  const rule = game?.rebuy ?? "any";
  if (rule === "any") return true;
  if (rule === "off") return false;
  const me = youId ? game?.seats[youId] : undefined;
  return me != null && me.stack === 0 && !me.inHand;
}
