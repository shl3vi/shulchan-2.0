/**
 * The dice game's rules: the one copy. The engine service runs them to decide every action, and
 * the app imports this same file (as `@rules/dice`) to show what each box would score. So this
 * file imports nothing: no Node, no React, no randomness of its own. The engine hands `apply`
 * the dice.
 *
 * A table plays one of three rule sets, chosen when it opens:
 * - "na", North American: 5 dice, 13 boxes, 35 at 63, a 100 for every extra Yatzy, and the joker.
 * - "sc", Scandinavian Yatzy: 5 dice, 15 boxes. Pairs and kinds score only their matching dice,
 *   the straights are fixed runs, full house scores its dice, and the top bonus is 50 at 63.
 * - "maxi", Maxi Yatzy: 6 dice, 20 boxes, 100 at 84, and rolls not used in a turn saved for later.
 */

export const RULES = ["na", "sc", "maxi"] as const;
export type Rules = (typeof RULES)[number];

/** The six number boxes at the top of every card. */
export const UPPER = ["ones", "twos", "threes", "fours", "fives", "sixes"] as const;

/**
 * Every box below the numbers, in any rule set. A key names what the box asks for, so "fiveKind"
 * is the Yatzy box when there are five dice, and five of a kind beside the Maxi Yatzy box when
 * there are six.
 */
export const LOWER_ALL = [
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

export type Category = (typeof UPPER)[number] | (typeof LOWER_ALL)[number];

/** The boxes below the numbers in each rule set, in the order the card reads them. */
export const LOWER: Record<Rules, readonly Category[]> = {
  na: ["threeKind", "fourKind", "fullHouse", "smallStraight", "largeStraight", "fiveKind", "chance"],
  sc: ["onePair", "twoPairs", "threeKind", "fourKind", "fullHouse", "smallStraight", "largeStraight", "chance", "fiveKind"],
  maxi: [
    "onePair",
    "twoPairs",
    "threePairs",
    "threeKind",
    "fourKind",
    "fiveKind",
    "fullHouse",
    "villa",
    "tower",
    "smallStraight",
    "largeStraight",
    "fullStraight",
    "chance",
    "sixKind",
  ],
};

/** Every box on a card of these rules: 13, 15 or 20. */
export function categoriesOf(rules: Rules): Category[] {
  return [...UPPER, ...LOWER[rules]];
}

/** Every box any card can have, for checking a request before the rules are known. */
export const CATEGORIES: readonly Category[] = [...UPPER, ...LOWER_ALL];

/** What the top six boxes must reach, and what reaching it earns. */
export const UPPER_BONUS: Record<Rules, { at: number; points: number }> = {
  na: { at: 63, points: 35 },
  sc: { at: 63, points: 50 },
  maxi: { at: 84, points: 100 },
};
/** North American only: each extra Yatzy after a 50 in the Yatzy box. */
export const FIVE_KIND_BONUS = 100;
export const ROLLS_PER_TURN = 3;
export const MAX_PLAYERS = 6;

export function diceCount(rules: Rules) {
  return rules === "maxi" ? 6 : 5;
}

/** A stored game from before rule sets is North American. */
export function rulesOf(game: { rules?: Rules } | null | undefined): Rules {
  return game?.rules === "sc" || game?.rules === "maxi" ? game.rules : "na";
}

export type Player = {
  id: string;
  name: string;
  scores: Partial<Record<Category, number>>;
  /** North American: extra Yatzys after the Yatzy box already holds 50. */
  fiveKindBonus: number;
  /** Maxi Yatzy: rolls left unused in earlier turns, to spend after a turn's three. */
  saved?: number;
  /** Left the table. Their turns are skipped and their card stays as it was. */
  left?: boolean;
  /** The card's total with bonuses, worked out again on every answer. */
  total?: number;
};

export type Game = {
  /** Absent on games stored before rule sets: North American. */
  rules?: Rules;
  players: Player[];
  /** Index into `players` of whose turn it is. */
  turn: number;
  dice: number[];
  held: boolean[];
  /** Rolls left this turn. 3 before the first roll; a box can be scored once it is below 3. */
  rollsLeft: number;
  /** Counts every roll, so phones can tell a new roll from the same faces again. */
  rolls: number;
  phase: "playing" | "over";
  /** The last box someone scored, for the phones to call out. */
  last: { playerId: string; category: Category; points: number } | null;
  /** Player ids with the highest total, once the game is over. */
  winners: string[];
};

export type Action =
  | { type: "roll" }
  | { type: "hold"; held: boolean[] }
  | { type: "score"; category: Category };

export class IllegalAction extends Error {}

/** Rolls one die, 1 to 6. Only the engine rolls for real. */
export type RollDie = () => number;

function counts(dice: number[]) {
  const out = [0, 0, 0, 0, 0, 0, 0];
  for (const face of dice) out[face] += 1;
  return out;
}

function sum(dice: number[]) {
  return dice.reduce((total, face) => total + face, 0);
}

/** Every die shows the same face: a Yatzy, or with six dice a Maxi Yatzy. */
export function isAllSame(dice: number[]) {
  return dice.length > 0 && dice.every((face) => face === dice[0]);
}

/** All five dice show the same face. */
export function isFiveKind(dice: number[]) {
  return counts(dice).includes(5);
}

function hasRun(dice: number[], length: number) {
  const faces = new Set(dice);
  for (let start = 1; start + length - 1 <= 6; start += 1) {
    let run = true;
    for (let face = start; face < start + length; face += 1) if (!faces.has(face)) run = false;
    if (run) return true;
  }
  return false;
}

function hasFaces(dice: number[], from: number, to: number) {
  const faces = new Set(dice);
  for (let face = from; face <= to; face += 1) if (!faces.has(face)) return false;
  return true;
}

/** The faces shown at least `size` times, highest first. */
function groups(tally: number[], size: number) {
  const out: number[] = [];
  for (let face = 6; face >= 1; face -= 1) if (tally[face] >= size) out.push(face);
  return out;
}

/** `pairs` different faces, each shown twice or more: the best ones, two dice each. */
function pairsScore(tally: number[], pairs: number) {
  const faces = groups(tally, 2);
  return faces.length >= pairs ? faces.slice(0, pairs).reduce((total, face) => total + face * 2, 0) : 0;
}

/** `size` dice of one face, the highest face that has them: those dice. */
function kindScore(tally: number[], size: number) {
  const faces = groups(tally, size);
  return faces.length > 0 ? faces[0] * size : 0;
}

/** `big` of one face and `small` of another, at their best: those dice. */
function houseScore(tally: number[], big: number, small: number) {
  let best = 0;
  for (const a of groups(tally, big)) {
    for (const b of groups(tally, small)) if (b !== a) best = Math.max(best, a * big + b * small);
  }
  return best;
}

/** The boxes a North American joker fills for their full score. */
export const JOKER_BOXES: readonly Category[] = ["fullHouse", "smallStraight", "largeStraight"];

/** North American: a five-of-a-kind, once the Yatzy box is filled (with 50 or with 0), is a joker. */
export function isJoker(dice: number[], player: Player | undefined, rules: Rules = "na") {
  return rules === "na" && isFiveKind(dice) && player?.scores.fiveKind !== undefined;
}

function scoreNorthAmerican(category: Category, dice: number[], tally: number[], player?: Player) {
  const most = Math.max(...tally);
  const joker = isJoker(dice, player);
  switch (category) {
    case "threeKind":
      return most >= 3 ? sum(dice) : 0;
    case "fourKind":
      return most >= 4 ? sum(dice) : 0;
    case "fullHouse":
      return joker || (tally.includes(3) && tally.includes(2)) ? 25 : 0;
    case "smallStraight":
      return joker || hasRun(dice, 4) ? 30 : 0;
    case "largeStraight":
      return joker || hasRun(dice, 5) ? 40 : 0;
    case "fiveKind":
      return most === 5 ? 50 : 0;
    case "chance":
      return sum(dice);
    default:
      return 0;
  }
}

/** Scandinavian and Maxi Yatzy: what a box asks for, it scores the dice that make it. */
function scoreByTheDice(rules: "sc" | "maxi", category: Category, dice: number[], tally: number[]) {
  switch (category) {
    case "onePair":
      return pairsScore(tally, 1);
    case "twoPairs":
      return pairsScore(tally, 2);
    case "threePairs":
      return rules === "maxi" ? pairsScore(tally, 3) : 0;
    case "threeKind":
      return kindScore(tally, 3);
    case "fourKind":
      return kindScore(tally, 4);
    case "fiveKind":
      // Five dice: the Yatzy box. Six: five of a kind, scored by its dice.
      if (rules === "sc") return tally.includes(5) ? 50 : 0;
      return kindScore(tally, 5);
    case "sixKind":
      return rules === "maxi" && tally.includes(6) ? 100 : 0;
    case "fullHouse":
      return houseScore(tally, 3, 2);
    case "villa":
      return rules === "maxi" ? houseScore(tally, 3, 3) : 0;
    case "tower":
      return rules === "maxi" ? houseScore(tally, 4, 2) : 0;
    case "smallStraight":
      return hasFaces(dice, 1, 5) ? 15 : 0;
    case "largeStraight":
      return hasFaces(dice, 2, 6) ? 20 : 0;
    case "fullStraight":
      return rules === "maxi" && hasFaces(dice, 1, 6) ? 21 : 0;
    case "chance":
      return sum(dice);
    default:
      return 0;
  }
}

/** What these dice score in a box, under these rules. A box the rules do not have scores 0. */
export function scoreFor(category: Category, dice: number[], player?: Player, rules: Rules = "na"): number {
  const tally = counts(dice);
  const upper = (UPPER as readonly Category[]).indexOf(category);
  if (upper >= 0) return tally[upper + 1] * (upper + 1);
  if (!LOWER[rules].includes(category)) return 0;
  return rules === "na" ? scoreNorthAmerican(category, dice, tally, player) : scoreByTheDice(rules, category, dice, tally);
}

/**
 * What a box usually earns over a game, below the numbers, for the hint that points at a good box.
 * Measured by playing many games with this same hint. Chance is set 5 higher than it earns, because
 * an open Chance is worth keeping for a bad roll later. A number box's target is what the top bonus
 * needs from it: three of its dice, or four with six dice.
 */
const PAR: Record<Rules, Partial<Record<Category, number>>> = {
  na: { threeKind: 21, fourKind: 17, fullHouse: 13, smallStraight: 29, largeStraight: 33, fiveKind: 19, chance: 25 },
  sc: { onePair: 9, twoPairs: 3, threeKind: 14, fourKind: 15, fullHouse: 6, smallStraight: 7, largeStraight: 11, chance: 25, fiveKind: 21 },
  maxi: {
    onePair: 10,
    twoPairs: 16,
    threePairs: 1,
    threeKind: 15,
    fourKind: 20,
    fiveKind: 19,
    fullHouse: 19,
    villa: 2,
    tower: 14,
    smallStraight: 12,
    largeStraight: 16,
    fullStraight: 9,
    chance: 32,
    sixKind: 32,
  },
};

function parOf(category: Category, rules: Rules) {
  const upper = (UPPER as readonly Category[]).indexOf(category);
  if (upper >= 0) return (upper + 1) * (diceCount(rules) === 6 ? 4 : 3);
  return PAR[rules][category] ?? 0;
}

/**
 * The open box these dice do best in, against what that box usually earns: a straight goes in its
 * straight before Chance, four sixes in Four of a kind before Three of a kind. When nothing fits,
 * the box that costs least to give up. Null only when no box is open.
 */
export function suggestBox(player: Player, dice: number[], rules: Rules = "na"): Category | null {
  let best: Category | null = null;
  let bestValue = -Infinity;
  let bestPoints = -1;
  for (const category of categoriesOf(rules)) {
    if (player.scores[category] !== undefined) continue;
    const points = scoreFor(category, dice, player, rules);
    const value = points - parOf(category, rules);
    // Level against their usual, the box that scores more now wins.
    if (value > bestValue || (value === bestValue && points > bestPoints)) {
      best = category;
      bestValue = value;
      bestPoints = points;
    }
  }
  return best;
}

export function upperTotal(player: Player) {
  return UPPER.reduce((total, category) => total + (player.scores[category] ?? 0), 0);
}

export function upperBonus(player: Player, rules: Rules = "na") {
  const bonus = UPPER_BONUS[rules];
  return upperTotal(player) >= bonus.at ? bonus.points : 0;
}

export function total(player: Player, rules: Rules = "na") {
  const boxes = categoriesOf(rules).reduce((sumSoFar, category) => sumSoFar + (player.scores[category] ?? 0), 0);
  const extra = rules === "na" ? player.fiveKindBonus * FIVE_KIND_BONUS : 0;
  return boxes + upperBonus(player, rules) + extra;
}

function noHolds(rules: Rules) {
  return Array.from({ length: diceCount(rules) }, () => false);
}

export function newGame(players: { id: string; name: string }[], rules: Rules = "na"): Game {
  if (players.length === 0) throw new IllegalAction("Nobody is seated");
  return {
    rules,
    players: players.slice(0, MAX_PLAYERS).map((player) => ({
      id: player.id,
      name: player.name,
      scores: {},
      fiveKindBonus: 0,
      ...(rules === "maxi" ? { saved: 0 } : {}),
    })),
    turn: 0,
    dice: Array.from({ length: diceCount(rules) }, (_, index) => index + 1),
    held: noHolds(rules),
    rollsLeft: ROLLS_PER_TURN,
    rolls: 0,
    phase: "playing",
    last: null,
    winners: [],
  };
}

function cardFull(player: Player, rules: Rules) {
  return categoriesOf(rules).every((category) => player.scores[category] !== undefined);
}

/** Ends the game when every player still here has a full card, and names the winners. */
function settle(game: Game): Game {
  const rules = rulesOf(game);
  const here = game.players.filter((player) => !player.left);
  if (here.length > 0 && !here.every((player) => cardFull(player, rules))) return game;
  const pool = here.length > 0 ? here : game.players;
  const best = Math.max(...pool.map((player) => total(player, rules)));
  return { ...game, phase: "over", winners: pool.filter((player) => total(player, rules) === best).map((player) => player.id) };
}

/** The next player after `from` who is still here and has boxes left, or -1. */
function nextTurn(game: Game, from: number) {
  const rules = rulesOf(game);
  for (let step = 1; step <= game.players.length; step += 1) {
    const index = (from + step) % game.players.length;
    const player = game.players[index];
    if (!player.left && !cardFull(player, rules)) return index;
  }
  return -1;
}

function freshTurn(game: Game, turn: number): Game {
  return { ...game, turn, held: noHolds(rulesOf(game)), rollsLeft: ROLLS_PER_TURN };
}

/** Maxi Yatzy: the turn's three rolls are spent, and this player has saved rolls to go on with. */
export function onSavedRoll(game: Game, player: Player | undefined) {
  return rulesOf(game) === "maxi" && game.rollsLeft === 0 && (player?.saved ?? 0) > 0;
}

/** The game as the engine answers it: every player's total filled in. */
export function present(game: Game): Game {
  const rules = rulesOf(game);
  return { ...game, players: game.players.map((player) => ({ ...player, total: total(player, rules) })) };
}

export function apply(game: Game, playerId: string, action: Action, die: RollDie): Game {
  if (game.phase === "over") throw new IllegalAction("The game is over");
  const rules = rulesOf(game);
  const current = game.players[game.turn];
  if (!current || current.id !== playerId) throw new IllegalAction("Not your turn");

  if (action.type === "roll") {
    const saved = onSavedRoll(game, current);
    if (game.rollsLeft <= 0 && !saved) throw new IllegalAction("No rolls left. Pick a box.");
    // The first roll of a turn throws every die; holds only count after it.
    const first = game.rollsLeft === ROLLS_PER_TURN;
    if (!first && game.held.every(Boolean)) throw new IllegalAction("Every die is kept");
    const dice = game.dice.map((face, index) => (!first && game.held[index] ? face : die()));
    const players = saved
      ? game.players.map((player, index) => (index === game.turn ? { ...player, saved: (player.saved ?? 0) - 1 } : player))
      : game.players;
    return {
      ...game,
      players,
      dice,
      held: first ? noHolds(rules) : game.held,
      rollsLeft: saved ? 0 : game.rollsLeft - 1,
      rolls: game.rolls + 1,
    };
  }

  if (action.type === "hold") {
    if (game.rollsLeft === ROLLS_PER_TURN) throw new IllegalAction("Roll first");
    if (game.rollsLeft === 0 && !onSavedRoll(game, current)) throw new IllegalAction("No rolls left. Pick a box.");
    if (!Array.isArray(action.held) || action.held.length !== game.dice.length) throw new IllegalAction("Invalid request");
    return { ...game, held: action.held.map(Boolean) };
  }

  if (action.type === "score") {
    if (game.rollsLeft === ROLLS_PER_TURN) throw new IllegalAction("Roll first");
    if (!categoriesOf(rules).includes(action.category)) throw new IllegalAction("Invalid request");
    if (current.scores[action.category] !== undefined) throw new IllegalAction("That box is already used");
    const points = scoreFor(action.category, game.dice, current, rules);
    const extraFive = rules === "na" && isFiveKind(game.dice) && current.scores.fiveKind === 50;
    const scored: Player = {
      ...current,
      scores: { ...current.scores, [action.category]: points },
      fiveKindBonus: current.fiveKindBonus + (extraFive ? 1 : 0),
      // Maxi Yatzy: the rolls this turn did not use wait for a later one.
      ...(rules === "maxi" ? { saved: (current.saved ?? 0) + game.rollsLeft } : {}),
    };
    const players = game.players.map((player, index) => (index === game.turn ? scored : player));
    const next: Game = { ...game, players, last: { playerId, category: action.category, points } };
    const settled = settle(next);
    if (settled.phase === "over") return { ...settled, rollsLeft: 0 };
    return freshTurn(settled, nextTurn(settled, game.turn));
  }

  throw new IllegalAction("Invalid request");
}

/** A player left the table. Their turns are skipped; the game ends if nobody else has boxes left. */
export function leave(game: Game, playerId: string): Game {
  const index = game.players.findIndex((player) => player.id === playerId);
  if (index < 0 || game.players[index].left || game.phase === "over") return game;
  const players = game.players.map((player, at) => (at === index ? { ...player, left: true } : player));
  const next = settle({ ...game, players });
  if (next.phase === "over") return next;
  if (game.turn !== index) return next;
  const turn = nextTurn(next, index);
  return turn < 0 ? settle(next) : freshTurn(next, turn);
}
