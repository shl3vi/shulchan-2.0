import type { SeatPlayer, TableRecord } from "../../store.js";
import { actPoker, readPoker } from "./engine.js";
import { SEATS } from "./seats.js";
import { AWAY_MAX, pokerOf, type PokerState } from "./state.js";

/** A departed player no longer has a socket that can act, so fold them when the hand is waiting on that seat. */
export async function foldDeparted(table: TableRecord) {
  for (let guard = 0; guard < SEATS; guard += 1) {
    const view = await readPoker(table);
    const seat = view.playerToActSeat;
    if (seat == null || !view.legalActions.includes("fold")) return;
    const actor = table.players.find((player) => player.seat === seat);
    if (!actor?.pendingRemoval) return;
    await actPoker(table, seat, "fold");
  }
}

/** Remembers what a player went with. Someone who joined without a device ID, as on the debug page, is not remembered. */
function rememberAway(state: PokerState, player: SeatPlayer, stack: number) {
  if (!player.personKey) return;
  const { [player.personKey]: _before, ...others } = state.away ?? {};
  const kept = Object.entries(others).slice(-(AWAY_MAX - 1));
  state.away = Object.fromEntries([...kept, [player.personKey, { stack, bought: state.bought[player.id] ?? state.buyIn }]]);
}

/** A leaving player stays listed while the engine still holds their seat, so the hand can finish around them. */
export async function dropRemovedPlayers(table: TableRecord) {
  const view = await readPoker(table);
  const live = new Set(view.seats.map((seat) => seat.seat));
  const state = pokerOf(table);
  const gone = table.players.filter((player) => player.pendingRemoval && !live.has(player.seat));
  for (const player of gone) {
    const chips = view.left?.find((entry) => entry.seat === player.seat);
    if (chips) rememberAway(state, player, chips.stack);
  }
  table.players = table.players.filter((player) => !gone.includes(player));
  const here = new Set(table.players.map((player) => player.id));
  for (const id of Object.keys(state.bought)) if (!here.has(id)) delete state.bought[id];
}
