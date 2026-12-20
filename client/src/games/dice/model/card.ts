import { suggestBox, total, type Category, type Player, type Rules } from "@rules/dice";

/**
 * Reading a scorecard, for any renderer. Screens import these from here and never from the rules,
 * so the rules have exactly one door into the app: the model.
 */
export {
  categoriesOf,
  diceCount,
  isAllSame,
  isJoker,
  JOKER_BOXES,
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

/** The open box to point the player at: the rules' hint, also when nothing fits and a box must be given up. */
export function bestBox(player: Player, dice: number[], rules: Rules): Category | null {
  return suggestBox(player, dice, rules);
}
