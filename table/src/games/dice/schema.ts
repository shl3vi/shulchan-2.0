import { z } from "zod";

/** Every box on any card. The engine checks the box is on this table's card. */
export const CATEGORIES = [
  "ones",
  "twos",
  "threes",
  "fours",
  "fives",
  "sixes",
  "onePair",
  "twoPairs",
  "threePairs",
  "threeKind",
  "fourKind",
  "fiveKind",
  "sixKind",
  "fullHouse",
  "villa",
  "tower",
  "smallStraight",
  "largeStraight",
  "fullStraight",
  "chance",
] as const;

/** The rule sets a table can play: North American, Scandinavian Yatzy, Maxi Yatzy. The engine knows each one's boxes. */
export const DICE_RULES = ["na", "sc", "maxi"] as const;
export type DiceRules = (typeof DICE_RULES)[number];

/** Each move's input, without its `type`. */
export const moveInputs = {
  start: z.object({}).strict(),
  roll: z.object({}).strict(),
  hold: z.object({ held: z.array(z.boolean()).min(5).max(6) }).strict(),
  score: z.object({ category: z.enum(CATEGORIES) }).strict(),
};

export type DiceAction =
  | { type: "roll" }
  | ({ type: "hold" } & z.infer<typeof moveInputs.hold>)
  | ({ type: "score" } & z.infer<typeof moveInputs.score>);

/** The host picks the rules. An app from before rule sets sends none and opens North American. */
export const openBody = z.object({ kind: z.literal("dice"), rules: z.enum(DICE_RULES).optional() }).strict();

export type DiceSettings = { rules: DiceRules };

export function readDiceSettings(body: unknown): { settings: DiceSettings } | { error: string } {
  const parsed = openBody.safeParse(body);
  return parsed.success ? { settings: { rules: parsed.data.rules ?? "na" } } : { error: "Invalid request" };
}
