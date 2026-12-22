import { seatedCount } from "../../players.js";
import type { TableRecord } from "../../store.js";
import { turnClock } from "../../turnClock.js";
import { backgammonMoves, playBackgammon } from "./engine.js";
import { backgammonOf, settledColors } from "./state.js";
import { noteBackgammon } from "./tally.js";

type Board = { phase: "opening" | "roll" | "move" | "offer" | "over"; turn: "white" | "black"; rolls?: number };

function boardOf(table: TableRecord) {
  return backgammonOf(table).board as Board | undefined;
}

/** The player who acts next: whose turn it is, or during a double offer the other one. */
function actorOf(table: TableRecord) {
  const board = boardOf(table);
  if (!board || board.phase === "over") return undefined;
  const colors = settledColors(table);
  if (colors.white == null || colors.black == null) return undefined;
  if (board.phase === "offer") return board.turn === "white" ? colors.black : colors.white;
  return colors[board.turn];
}

/** Rolling and moving the checkers are one turn. An offered double is a turn of its own. */
function turnKey(table: TableRecord) {
  const board = boardOf(table);
  const actor = actorOf(table);
  if (!board || !actor || seatedCount(table) < 2) return null;
  const rolls = board.rolls ?? 0;
  return `${actor}:${board.phase === "offer" ? "offer" : "turn"}:${board.phase === "move" ? rolls - 1 : rolls}`;
}

/** A roll, then at most four checkers. */
const STEPS = 6;

export const backgammonClock = turnClock({
  seconds: 90,
  stateOf: backgammonOf,
  key: turnKey,
  /** Rolls and plays the first legal moves. A double nobody answers is passed, as a hand nobody plays is folded. */
  async playFor(table) {
    const state = backgammonOf(table);
    const actor = actorOf(table)!;
    const key = turnKey(table);
    const notes: Parameters<typeof noteBackgammon>[] = [];
    for (let step = 0; step < STEPS && turnKey(table) === key; step += 1) {
      const board = boardOf(table)!;
      const games = state.log.length;
      const next = board.phase === "offer"
        ? { type: "answer" as const, accept: false }
        : board.phase === "move"
          ? { type: "move" as const, ...(await backgammonMoves(board))[0]! }
          : { type: "roll" as const };
      const after = (await playBackgammon(table, actor, next)) as Board;
      notes.push([table.id, board, after, state.log.length - games]);
    }
    return async () => {
      for (const note of notes) await noteBackgammon(...note);
    };
  },
});
