import type { TableRecord } from "../../store.js";
import type { Clocked } from "../../turnClock.js";
import type { DiceRules } from "./schema.js";

/** The engine's game, as far as the table needs to read it. */
export type DicePlay = {
  /** Absent on games from before rule sets: North American. */
  rules?: DiceRules;
  phase: "playing" | "over";
  turn: number;
  rolls: number;
  /** Rolls left this turn: 3 before the first. */
  rollsLeft: number;
  players: { id: string; name: string; left?: boolean; total?: number }[];
  winners: string[];
};

export type DiceWin = {
  /** Everyone who played, with their final total, best first. `left` marks who left before the end. */
  scores: { name: string; total: number; left?: true }[];
  winners: string[];
};

/** The dice game's part of the table record, at `table.game`. */
export type DiceState = Clocked & {
  kind: "dice";
  /** The rules every game at this table plays, chosen when it opened. Absent on older tables: North American. */
  rules?: DiceRules;
  /** The engine's game, or null before the first game is started. */
  play: DicePlay | null;
  /** Finished games, newest last, at most 40. */
  log: DiceWin[];
};

export function diceOf(table: TableRecord): DiceState {
  if (table.game.kind !== "dice") throw new Error("This table is not dice");
  return table.game as DiceState;
}

export function diceRules(state: DiceState): DiceRules {
  return state.rules ?? "na";
}

/** The player whose turn it is, or undefined when no game is under way. */
export function diceActor(play: DicePlay | null) {
  if (!play || play.phase !== "playing") return undefined;
  return play.players[play.turn]?.id;
}

/** Records a finished game once, as it ends. */
export function noteDiceWin(state: DiceState, previous: DicePlay | null, next: DicePlay) {
  if (next.phase !== "over" || previous?.phase === "over") return;
  const scores = next.players
    .map((player) => ({ name: player.name, total: player.total ?? 0, ...(player.left ? { left: true as const } : {}) }))
    .sort((a, b) => b.total - a.total);
  const winners = next.players.filter((player) => next.winners.includes(player.id)).map((player) => player.name);
  state.log = [...state.log, { scores, winners }].slice(-40);
}
