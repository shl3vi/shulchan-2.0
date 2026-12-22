import { turnClock } from "../../turnClock.js";
import { playTiles } from "./engine.js";
import { noteTilesWin, tilesActor, tilesOf } from "./state.js";
import { noteTiles } from "./tally.js";

export const tilesClock = turnClock({
  // Longer than the other games: a turn can move the whole table around.
  seconds: 120,
  stateOf: tilesOf,
  key(table) {
    const { play } = tilesOf(table);
    const actor = tilesActor(play);
    return play && actor ? `${actor}:${play.turns}` : null;
  },
  /** Draws a tile, or passes when none are left. */
  async playFor(table) {
    const state = tilesOf(table);
    const previous = state.play!;
    const next = await playTiles(previous, tilesActor(previous)!, { type: "draw" });
    noteTilesWin(state, previous, next);
    state.play = next;
    return () => noteTiles(table.id, previous, next, false);
  },
});
