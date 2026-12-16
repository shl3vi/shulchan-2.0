import { arrange, colorOf, COLORS, isJoker, numberOf, readSet } from "@rules/tiles";

/**
 * Reading tiles and sets, for any renderer. Screens import these from here and never from the
 * rules, so the rules have exactly one door into the app: the model.
 */
export { colorOf, FIRST_MELD, isJoker, numberOf, readSet } from "@rules/tiles";

const colorRank = (tile: string) => (isJoker(tile) ? 9 : COLORS.indexOf(colorOf(tile) as (typeof COLORS)[number]));

/**
 * A set as the player builds it: a good set in the engine's own order, and a set in progress by
 * number, or by colour when it is all one colour, with jokers last.
 */
export function arrangeDraft(tiles: string[]): string[] {
  if (readSet(tiles)) return arrange(tiles);
  const plain = tiles.filter((tile) => !isJoker(tile));
  const jokers = tiles.filter(isJoker);
  const sameColor = plain.length > 1 && plain.every((tile) => colorOf(tile) === colorOf(plain[0]!));
  const sorted = plain.slice().sort((a, b) =>
    sameColor ? numberOf(a) - numberOf(b) : numberOf(a) - numberOf(b) || colorRank(a) - colorRank(b),
  );
  return [...sorted, ...jokers];
}

/** The rack in one of two orders: by colour then number ("runs"), or by number then colour ("groups"). */
export function sortRack(rack: string[], mode: "runs" | "groups") {
  return rack.slice().sort((a, b) => {
    if (isJoker(a) !== isJoker(b)) return isJoker(a) ? 1 : -1;
    if (mode === "runs") return colorRank(a) - colorRank(b) || numberOf(a) - numberOf(b) || a.localeCompare(b);
    return numberOf(a) - numberOf(b) || colorRank(a) - colorRank(b) || a.localeCompare(b);
  });
}
