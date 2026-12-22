import assert from "node:assert/strict";
import { test } from "node:test";
import { releaseSeat } from "./players.js";
import type { SeatPlayer, TableRecord } from "./store.js";

const seat = (id: string, at: number, extra: Partial<SeatPlayer> = {}): SeatPlayer => ({ id, name: id, secret: id, seat: at, ...extra });

function table(players: SeatPlayer[], mediaEpoch?: number) {
  return { v: 2, id: "T", password: "123456", players, mediaEpoch, game: { kind: "backgammon", board: null, log: [], colors: {} } } as unknown as TableRecord;
}

test("a player who had video leaves, and the table moves to its next video room", async () => {
  const first = table([seat("a", 0, { video: true }), seat("b", 1)]);
  assert.equal(await releaseSeat(first, "a"), 0);
  assert.equal(first.mediaEpoch, 1);
  const later = table([seat("a", 0, { video: true }), seat("b", 1)], 4);
  assert.equal(await releaseSeat(later, "a"), 4);
  assert.equal(later.mediaEpoch, 5);
});

test("a player who never had video leaves the others' room alone", async () => {
  const record = table([seat("a", 0), seat("b", 1, { video: true })], 2);
  assert.equal(await releaseSeat(record, "a"), undefined);
  assert.equal(record.mediaEpoch, 2);
});
