import assert from "node:assert/strict";
import test from "node:test";
import {
  apply,
  categoriesOf,
  IllegalAction,
  isJoker,
  newGame,
  present,
  scoreFor,
  suggestBox,
  total,
  type Category,
  type Game,
  type Player,
  type Rules,
} from "./rules.js";

/** A die that rolls these faces, in turn. */
function rolling(...faces: number[]) {
  let at = 0;
  return () => faces[at++ % faces.length];
}

function card(scores: Partial<Record<Category, number>>, extra: Partial<Player> = {}): Player {
  return { id: "a", name: "A", scores, fiveKindBonus: 0, ...extra };
}

test("a card has 13, 15 or 20 boxes", () => {
  assert.equal(categoriesOf("na").length, 13);
  assert.equal(categoriesOf("sc").length, 15);
  assert.equal(categoriesOf("maxi").length, 20);
});

test("North American scores as before, joker included", () => {
  assert.equal(scoreFor("threeKind", [3, 3, 3, 1, 2]), 12);
  assert.equal(scoreFor("fullHouse", [2, 2, 3, 3, 3]), 25);
  assert.equal(scoreFor("smallStraight", [1, 2, 3, 4, 6]), 30);
  assert.equal(scoreFor("largeStraight", [2, 3, 4, 5, 6]), 40);
  assert.equal(scoreFor("fiveKind", [4, 4, 4, 4, 4]), 50);
  assert.equal(scoreFor("fullHouse", [4, 4, 4, 4, 4], card({ fiveKind: 50 })), 25);
  assert.equal(scoreFor("onePair", [4, 4, 1, 2, 3]), 0, "no pair box in North American");
});

test("Scandinavian pairs and kinds score only their matching dice", () => {
  const sc = (category: Category, dice: number[]) => scoreFor(category, dice, undefined, "sc");
  assert.equal(sc("onePair", [5, 5, 6, 6, 1]), 12);
  assert.equal(sc("twoPairs", [5, 5, 6, 6, 1]), 22);
  assert.equal(sc("twoPairs", [5, 5, 5, 5, 1]), 0, "two pairs of one number is not two pairs");
  assert.equal(sc("threeKind", [4, 4, 4, 6, 6]), 12);
  assert.equal(sc("fourKind", [2, 2, 2, 2, 6]), 8);
  assert.equal(sc("fullHouse", [4, 4, 5, 5, 5]), 23);
  assert.equal(sc("fullHouse", [5, 5, 5, 5, 5]), 0, "a full house needs two numbers");
  assert.equal(sc("smallStraight", [5, 4, 3, 2, 1]), 15);
  assert.equal(sc("smallStraight", [2, 3, 4, 5, 6]), 0, "small is 1 to 5 only");
  assert.equal(sc("largeStraight", [2, 3, 4, 5, 6]), 20);
  assert.equal(sc("chance", [1, 2, 3, 4, 6]), 16);
  assert.equal(sc("fiveKind", [3, 3, 3, 3, 3]), 50);
  assert.equal(sc("villa", [3, 3, 3, 4, 4]), 0, "no villa in Scandinavian");
});

test("Maxi Yatzy boxes for six dice", () => {
  const mx = (category: Category, dice: number[]) => scoreFor(category, dice, undefined, "maxi");
  assert.equal(mx("onePair", [6, 6, 5, 5, 1, 2]), 12);
  assert.equal(mx("twoPairs", [6, 6, 5, 5, 4, 4]), 22, "the best two of three pairs");
  assert.equal(mx("threePairs", [6, 6, 5, 5, 4, 4]), 30);
  assert.equal(mx("threePairs", [6, 6, 6, 6, 4, 4]), 0);
  assert.equal(mx("fiveKind", [2, 2, 2, 2, 2, 6]), 10);
  assert.equal(mx("sixKind", [2, 2, 2, 2, 2, 2]), 100);
  assert.equal(mx("fullHouse", [6, 6, 6, 2, 2, 1]), 22, "three and two of those six dice");
  assert.equal(mx("fullHouse", [6, 6, 6, 6, 5, 5]), 28, "four of a number still makes the three");
  assert.equal(mx("villa", [3, 3, 3, 4, 4, 4]), 21);
  assert.equal(mx("tower", [1, 1, 1, 1, 6, 6]), 16);
  assert.equal(mx("tower", [6, 6, 6, 6, 1, 1]), 26);
  assert.equal(mx("smallStraight", [1, 2, 3, 4, 5, 5]), 15);
  assert.equal(mx("largeStraight", [2, 3, 4, 5, 6, 6]), 20);
  assert.equal(mx("fullStraight", [6, 5, 4, 3, 2, 1]), 21);
  assert.equal(mx("chance", [6, 6, 6, 6, 6, 5]), 35);
});

/** The best each box can score, for a card's highest total. */
function bestCard(rules: Rules): Player {
  const dice = rules === "maxi" ? 6 : 5;
  const best: Partial<Record<Category, number>> = {};
  for (const category of categoriesOf(rules)) {
    let top = 0;
    const faces = Array.from({ length: dice }, () => 1);
    for (;;) {
      top = Math.max(top, scoreFor(category, faces, undefined, rules));
      let at = 0;
      while (at < dice && faces[at] === 6) faces[at++] = 1;
      if (at === dice) break;
      faces[at] += 1;
    }
    best[category] = top;
  }
  return card(best);
}

test("highest totals: 374 Scandinavian, 649 Maxi Yatzy", () => {
  assert.equal(total(bestCard("sc"), "sc"), 374);
  assert.equal(total(bestCard("maxi"), "maxi"), 649);
});

test("top bonus: 35 at 63, 50 at 63, 100 at 84", () => {
  const upper = (each: number) => ({ ones: each, twos: each * 2, threes: each * 3, fours: each * 4, fives: each * 5, sixes: each * 6 });
  assert.equal(total(card(upper(3)), "na"), 63 + 35);
  assert.equal(total(card(upper(3)), "sc"), 63 + 50);
  assert.equal(total(card(upper(3)), "maxi"), 63);
  assert.equal(total(card(upper(4)), "maxi"), 84 + 100);
  assert.equal(total(card({ fiveKind: 50 }, { fiveKindBonus: 2 }), "sc"), 50, "no extra Yatzy outside North American");
});

test("a new game has the rules' dice", () => {
  const players = [{ id: "a", name: "A" }];
  assert.equal(newGame(players).dice.length, 5);
  assert.equal(newGame(players, "sc").dice.length, 5);
  const maxi = newGame(players, "maxi");
  assert.equal(maxi.dice.length, 6);
  assert.equal(maxi.held.length, 6);
  assert.equal(maxi.players[0].saved, 0);
});

test("a game stored before rule sets plays North American", () => {
  const old = newGame([{ id: "a", name: "A" }]) as Game;
  delete old.rules;
  const rolled = apply(old, "a", { type: "roll" }, rolling(2, 2, 3, 3, 3));
  const scored = apply(rolled, "a", { type: "score", category: "fullHouse" }, rolling(1));
  assert.equal(scored.players[0].scores.fullHouse, 25);
  assert.throws(() => apply(rolled, "a", { type: "score", category: "onePair" }, rolling(1)), IllegalAction);
});

test("holds must cover every die", () => {
  const game = apply(newGame([{ id: "a", name: "A" }], "maxi"), "a", { type: "roll" }, rolling(1));
  assert.throws(() => apply(game, "a", { type: "hold", held: [true, true, true, true, true] }, rolling(1)), IllegalAction);
  const held = apply(game, "a", { type: "hold", held: [true, true, true, true, true, false] }, rolling(1));
  assert.deepEqual(held.held, [true, true, true, true, true, false]);
});

test("Maxi Yatzy saves the rolls a turn leaves, to spend after a later turn's three", () => {
  const players = [{ id: "a", name: "A" }, { id: "b", name: "B" }];
  let game = newGame(players, "maxi");
  // A scores after one roll: two saved.
  game = apply(game, "a", { type: "roll" }, rolling(1, 2, 3, 4, 5, 6));
  game = apply(game, "a", { type: "score", category: "fullStraight" }, rolling(1));
  assert.equal(game.players[0].saved, 2);
  assert.equal(game.players[0].scores.fullStraight, 21);
  // B uses all three and saves none, and cannot roll a fourth time.
  for (let roll = 0; roll < 3; roll += 1) game = apply(game, "b", { type: "roll" }, rolling(2));
  assert.throws(() => apply(game, "b", { type: "roll" }, rolling(2)), /No rolls left/);
  game = apply(game, "b", { type: "score", category: "sixKind" }, rolling(1));
  assert.equal(game.players[1].saved, 0);
  assert.equal(game.players[1].scores.sixKind, 100);
  // A rolls three times, then spends both saved rolls, keeping dice between them.
  for (let roll = 0; roll < 3; roll += 1) game = apply(game, "a", { type: "roll" }, rolling(3, 3, 3, 1, 1, 1));
  game = apply(game, "a", { type: "hold", held: [true, true, true, false, false, false] }, rolling(1));
  game = apply(game, "a", { type: "roll" }, rolling(3, 4, 4));
  assert.deepEqual(game.dice, [3, 3, 3, 3, 4, 4]);
  assert.equal(game.players[0].saved, 1);
  assert.equal(game.rollsLeft, 0);
  game = apply(game, "a", { type: "roll" }, rolling(3, 4, 4));
  assert.equal(game.players[0].saved, 0);
  assert.throws(() => apply(game, "a", { type: "roll" }, rolling(3)), /No rolls left/);
  game = apply(game, "a", { type: "score", category: "tower" }, rolling(1));
  assert.equal(game.players[0].scores.tower, 20);
});

test("a Scandinavian game ends after 15 rounds with totals filled in", () => {
  let game = newGame([{ id: "a", name: "A" }], "sc");
  for (const category of categoriesOf("sc")) {
    game = apply(game, "a", { type: "roll" }, rolling(6));
    game = apply(game, "a", { type: "score", category }, rolling(1));
  }
  assert.equal(game.phase, "over");
  assert.deepEqual(game.winners, ["a"]);
  // Six sixes in every box: 30 on top (no bonus), pair 12, three 18, four 24, yatzy 50, chance 30.
  assert.equal(present(game).players[0].total, 30 + 12 + 18 + 24 + 50 + 30);
});

test("the hint weighs a box against what it usually earns, not by its points alone", () => {
  // A small straight goes in its box, not in Chance for 24.
  assert.equal(suggestBox(card({}), [6, 6, 5, 4, 3], "na"), "smallStraight");
  // Four sixes: Four of a kind, though Three of a kind scores the same 25.
  assert.equal(suggestBox(card({}), [6, 6, 6, 6, 1], "na"), "fourKind");
  assert.equal(suggestBox(card({}), [6, 6, 5, 4, 3], "sc"), "onePair");
  assert.equal(suggestBox(card({}), [6, 6, 5, 5, 4, 4], "maxi"), "threePairs");
  assert.equal(suggestBox(card({}), [2, 2, 2, 2, 2], "na"), "fiveKind");
  // One pair (10) and Three of a kind (15) are both at their usual: the higher score wins.
  assert.equal(suggestBox(card({}), [5, 1, 4, 5, 2, 5], "maxi"), "threeKind");
});

test("when nothing fits, the hint points at the box that costs least to give up", () => {
  const left: Category[] = ["ones", "fiveKind", "fullHouse"];
  const full = card(Object.fromEntries(categoriesOf("na").filter((box) => !left.includes(box)).map((box) => [box, 1])));
  assert.equal(suggestBox(full, [2, 3, 4, 6, 6], "na"), "ones");
  assert.equal(suggestBox(card(Object.fromEntries(categoriesOf("na").map((box) => [box, 0]))), [1, 2, 3, 4, 6], "na"), null);
});

test("a second Yatzy is a joker only under North American rules, once the Yatzy box is filled", () => {
  assert.equal(isJoker([4, 4, 4, 4, 4], card({}), "na"), false);
  assert.equal(isJoker([4, 4, 4, 4, 4], card({ fiveKind: 50 }), "na"), true);
  assert.equal(isJoker([4, 4, 4, 4, 4], card({ fiveKind: 0 }), "na"), true);
  assert.equal(isJoker([4, 4, 4, 4, 3], card({ fiveKind: 50 }), "na"), false);
  assert.equal(isJoker([4, 4, 4, 4, 4], card({ fiveKind: 50 }), "sc"), false);
});
