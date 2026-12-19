import assert from "node:assert/strict";
import test from "node:test";
import { dice } from "./index.js";
import { moveInputs, readDiceSettings } from "./schema.js";
import { diceOf } from "./state.js";
import type { TableRecord } from "../../store.js";

test("the host picks the rules when opening a dice table", () => {
  assert.deepEqual(readDiceSettings({ kind: "dice", rules: "sc" }), { settings: { rules: "sc" } });
  assert.deepEqual(readDiceSettings({ kind: "dice", rules: "maxi" }), { settings: { rules: "maxi" } });
  // An app from before rule sets sends none.
  assert.deepEqual(readDiceSettings({ kind: "dice" }), { settings: { rules: "na" } });
  assert.deepEqual(readDiceSettings({ kind: "dice", rules: "trademarked" }), { error: "Invalid request" });
});

test("a new table keeps its rules, and the snapshot shows them", async () => {
  const game = await dice.open({ rules: "maxi" });
  const table = { game, players: [] } as unknown as TableRecord;
  assert.equal(diceOf(table).rules, "maxi");
  const view = await dice.view(table);
  assert.equal((view.game as { rules?: string }).rules, "maxi");
  // A table stored before rule sets is North American.
  delete (game as { rules?: string }).rules;
  assert.equal(((await dice.view(table)).game as { rules?: string }).rules, "na");
});

test("holds come for five or six dice", () => {
  assert.ok(moveInputs.hold.safeParse({ held: [true, false, false, false, false, true] }).success);
  assert.ok(moveInputs.hold.safeParse({ held: [true, false, false, false, false] }).success);
  assert.ok(!moveInputs.hold.safeParse({ held: [true, false, false, false] }).success);
  assert.ok(moveInputs.score.safeParse({ category: "villa" }).success);
});
