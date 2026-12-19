import { categoriesOf, scoreFor, total, type Category, type Player, type Rules } from "@rules/dice";

/**
 * Reading a scorecard, for any renderer. Screens import these from here and never from the rules,
 * so the rules have exactly one door into the app: the model.
 */
export {
  categoriesOf,
  diceCount,
  isAllSame,
  LOWER,
  ROLLS_PER_TURN,
  RULES,
  rulesOf,
  scoreFor,
  UPPER,
  UPPER_BONUS,
  upperBonus,
  upperTotal,
} from "@rules/dice";
export type { Category, Game as DiceGame, Player as DicePlayer, Rules as DiceRules } from "@rules/dice";

/** A card's total with bonuses: the engine's figure when it sent one, else worked out the same way. */
export function totalOf(player: Player, rules: Rules) {
  return typeof player.total === "number" ? player.total : total(player, rules);
}

/** The open box worth the most with these dice, to point the player at a good choice. */
export function bestBox(player: Player, dice: number[], rules: Rules): Category | null {
  let best: Category | null = null;
  let bestPoints = 0;
  for (const category of categoriesOf(rules)) {
    if (player.scores[category] !== undefined) continue;
    const points = scoreFor(category, dice, player, rules);
    if (points > bestPoints) {
      best = category;
      bestPoints = points;
    }
  }
  return best;
}
