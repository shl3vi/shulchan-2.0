import type { Category, DiceRules } from "@/games/dice/model/card";
import type { MessageKey } from "@/i18n";

const NAMES: Record<Category, MessageKey> = {
  ones: "dcOnes",
  twos: "dcTwos",
  threes: "dcThrees",
  fours: "dcFours",
  fives: "dcFives",
  sixes: "dcSixes",
  onePair: "dcOnePair",
  twoPairs: "dcTwoPairs",
  threePairs: "dcThreePairs",
  threeKind: "dcThreeKind",
  fourKind: "dcFourKind",
  fiveKind: "dcFiveKind",
  sixKind: "dcSixKind",
  fullHouse: "dcFullHouse",
  villa: "dcVilla",
  tower: "dcTower",
  smallStraight: "dcSmallStraight",
  largeStraight: "dcLargeStraight",
  fullStraight: "dcFullStraight",
  chance: "dcChance",
};

/** On the Scandinavian and Maxi cards the straights are fixed runs, and the card names them by the run. */
const RUNS: Partial<Record<Category, MessageKey>> = {
  smallStraight: "dcStraight15",
  largeStraight: "dcStraight26",
  fullStraight: "dcStraight16",
};

/**
 * A box's name. With six dice "fiveKind" is five of a kind, beside the Maxi Yatzy box; with five it
 * is the Yatzy box. `short` is the card's own wording.
 */
export function boxLabel(category: Category, rules: DiceRules, short = false): MessageKey {
  if (rules === "maxi" && category === "fiveKind") return "dcFiveSame";
  if (short && rules !== "na") return RUNS[category] ?? NAMES[category];
  return NAMES[category];
}

/** The box every die the same fills: the card shows it in gold. */
export function topBox(rules: DiceRules): Category {
  return rules === "maxi" ? "sixKind" : "fiveKind";
}
