import { REFUSAL, TableRefused } from "../../errors.js";
import { assertPlaying, noteActivity } from "../../idle.js";
import { TABLE_UNCHANGED, type TableRecord } from "../../store.js";
import type { GameMove } from "../types.js";
import { diceClock } from "./clock.js";
import { openingDice, playDice } from "./engine.js";
import { moveInputs, type DiceAction } from "./schema.js";
import { MAX_PLAYERS } from "./seats.js";
import { diceOf, diceRules, noteDiceWin, type DicePlay } from "./state.js";
import { noteDice } from "./tally.js";

type MoveMark = { previous: DicePlay | null; next: DicePlay; started: boolean };

/** The players of a new game: everyone seated, in seat order, up to six. */
export function diceLineup(table: TableRecord) {
  return table.players
    .filter((player) => !player.pendingRemoval)
    .sort((a, b) => a.seat - b.seat)
    .slice(0, MAX_PLAYERS);
}

const start: GameMove<object, MoveMark | typeof TABLE_UNCHANGED> = {
  schema: moveInputs.start,
  failure: "Could not start the game",
  async run({ table, seat }) {
    assertPlaying(table);
    const state = diceOf(table);
    const inPlay = state.play?.phase === "playing";
    // Anyone seated starts a game when none is running. Starting over mid-game is the admin's call.
    // Only the admin's menu offers a restart, so a start from anyone else during a game is "Play again"
    // tapped as someone else's start went through: the game they asked for is already on. And a game
    // nobody has rolled in yet is already a fresh start, so the admin's tap changes nothing either.
    if (inPlay && (seat.id !== table.adminId || state.play!.rolls === 0)) return TABLE_UNCHANGED;
    const previous = state.play;
    const next = await openingDice(diceLineup(table), diceRules(state));
    state.play = next;
    delete state.turn;
    noteActivity(table, Date.now());
    return { previous, next, started: true };
  },
  async after(context, mark) {
    if (mark && mark !== TABLE_UNCHANGED) await noteDice(context.tableId, mark.previous, mark.next, mark.started);
  },
};

function play<Type extends DiceAction["type"]>(type: Type): GameMove<object, MoveMark> {
  return {
    schema: moveInputs[type],
    failure: "Dice move failed",
    async run({ table, seat }, input) {
      assertPlaying(table);
      const state = diceOf(table);
      if (!state.play) throw new TableRefused("invalid", "Start a game first", REFUSAL.notStarted);
      const previous = state.play;
      const next = await playDice(previous, seat.id, { type, ...input } as DiceAction);
      noteDiceWin(state, previous, next);
      state.play = next;
      noteActivity(table, Date.now());
      return { previous, next, started: false };
    },
    async after(context, mark) {
      // A refused move leaves this phone showing its own guess, such as a held die, so send it the real game.
      if (!mark) {
        await context.resync();
        return;
      }
      await noteDice(context.tableId, mark.previous, mark.next, mark.started);
    },
  };
}

export const diceMoves: Record<string, GameMove> = {
  start,
  roll: play("roll"),
  hold: play("hold"),
  score: play("score"),
  turnTime: diceClock.turnTime,
};
