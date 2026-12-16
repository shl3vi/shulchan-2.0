import { CATEGORIES, scoreFor, total, type Category, type Player } from "@rules/dice";

/**
 * Reading a scorecard, for any renderer. Screens import these from here and never from the rules,
 * so the rules have exactly one door into the app: the model.
 */
export { isFiveKind, LOWER, ROLLS_PER_TURN, scoreFor, UPPER, UPPER_BONUS, UPPER_BONUS_AT, upperTotal } from "@rules/dice";
export type { Category, Game as DiceGame, Player as DicePlayer } from "@rules/dice";

/** A card's total with bonuses: the engine's figure when it sent one, else worked out the same way. */
export function totalOf(player: Player) {
  return typeof player.total === "number" ? player.total : total(player);
}

/** The open box worth the most with these dice, to point the player at a good choice. */
export function bestBox(player: Player, dice: number[]): Category | null {
  let best: Category | null = null;
  let bestPoints = 0;
  for (const category of CATEGORIES) {
    if (player.scores[category] !== undefined) continue;
    const points = scoreFor(category, dice, player);
    if (points > bestPoints) {
      best = category;
      bestPoints = points;
    }
  }
  return best;
}
