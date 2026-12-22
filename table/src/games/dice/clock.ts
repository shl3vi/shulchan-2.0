import { turnClock } from "../../turnClock.js";
import { playDice, previewDice } from "./engine.js";
import type { CATEGORIES } from "./schema.js";
import { diceActor, diceOf, noteDiceWin, type DicePlay } from "./state.js";
import { noteDice } from "./tally.js";

const ROLLS_PER_TURN = 3;

function boxesFilled(play: DicePlay) {
  return play.players.reduce((count, player) => count + Object.keys((player as { scores?: object }).scores ?? {}).length, 0);
}

export const diceClock = turnClock({
  seconds: 90,
  stateOf: diceOf,
  /** A turn ends with a filled box. Someone playing alone holds nobody up. */
  key(table) {
    const { play } = diceOf(table);
    const actor = diceActor(play);
    if (!play || !actor || play.players.filter((player) => !player.left).length < 2) return null;
    return `${actor}:${boxesFilled(play)}`;
  },
  /** Scores the dice as they lie in the box the engine suggests. Someone who has not rolled gets one roll. */
  async playFor(table) {
    const state = diceOf(table);
    const previous = state.play!;
    const actor = diceActor(previous)!;
    let play = previous;
    if (play.rollsLeft >= ROLLS_PER_TURN) play = await playDice(play, actor, { type: "roll" });
    const { suggested } = await previewDice(play);
    if (!suggested) throw new Error("No open box to score");
    play = await playDice(play, actor, { type: "score", category: suggested as (typeof CATEGORIES)[number] });
    noteDiceWin(state, previous, play);
    state.play = play;
    return () => noteDice(table.id, previous, play, false);
  },
});
