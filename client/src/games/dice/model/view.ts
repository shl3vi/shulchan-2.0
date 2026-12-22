import type { TableSnapshot } from "@/game/types";
import { rulesOf, type Game as DiceGame, type Rules } from "@rules/dice";

/** The dice game's part of the snapshot, at `state.game`. */
export type DiceView = {
  kind: "dice";
  /** Seconds for each turn, or 0 for no clock. */
  turnSeconds: number;
  /** The table's rules. A server from before rule sets sends none: North American. */
  rules?: Rules;
  /** The game, or null before anyone has started one. */
  play: DiceGame | null;
  /** Finished games, newest last. */
  log: { scores: { name: string; total: number; left?: boolean }[]; winners: string[] }[];
};

export function diceView(state: TableSnapshot | null): DiceView | null {
  return state?.game.kind === "dice" ? (state.game as DiceView) : null;
}

/** The rules this table plays: the game's own once one has started, else the table's. */
export function diceRulesOf(view: DiceView | null): Rules {
  return view?.play?.rules ? rulesOf(view.play) : rulesOf(view);
}
