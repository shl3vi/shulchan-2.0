import { engineAnswers, enginePost } from "../../engines.js";
import type { SeatPlayer } from "../../store.js";
import type { DiceAction, DiceRules } from "./schema.js";
import type { DicePlay } from "./state.js";

const diceUrl = process.env.DICE_ENGINE_URL ?? "http://127.0.0.1:4003";

export function diceEngineAnswers() {
  return engineAnswers(diceUrl);
}

/** A new game for these players, in seat order, under the table's rules. */
export function openingDice(players: Pick<SeatPlayer, "id" | "name">[], rules: DiceRules) {
  return enginePost<DicePlay>(diceUrl, "/games", { players: players.map(({ id, name }) => ({ id, name })), rules });
}

/** The engine rolls the dice and checks the turn and every box. */
export function playDice(game: DicePlay, playerId: string, action: DiceAction) {
  return enginePost<DicePlay>(diceUrl, "/apply", { game, playerId, action });
}

export function leaveDice(game: DicePlay, playerId: string) {
  return enginePost<DicePlay>(diceUrl, "/leave", { game, playerId });
}

/** What each open box on the current card would score, and the suggested box: for the debug page. */
export function previewDice(game: DicePlay) {
  return enginePost<{ scores: Record<string, number>; suggested: string | null }>(diceUrl, "/preview", { game });
}
