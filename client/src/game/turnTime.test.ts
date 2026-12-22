import assert from "node:assert/strict";
import test from "node:test";
import { nextTurnTime, runningClock, TURN_SECONDS_CHOICES } from "./turnTime.ts";

const at = (turnDeadline?: number, serverNow?: number) => ({ status: { turnDeadline }, serverNow }) as never;

test("the clock counts from the server's own time, and never below zero", () => {
  assert.equal(runningClock(null), null);
  assert.equal(runningClock(at(undefined, 1000)), null);
  assert.equal(runningClock(at(5000, 1000))?.leftMs, 4000);
  assert.equal(runningClock(at(500, 1000))?.leftMs, 0);
  assert.notEqual(runningClock(at(5000, 1000))?.stamp, runningClock(at(5000, 1001))?.stamp);
});

test("tapping the turn time goes through every choice and back to the first", () => {
  let seconds = TURN_SECONDS_CHOICES[0]!;
  const seen = TURN_SECONDS_CHOICES.map(() => (seconds = nextTurnTime(seconds)));
  assert.deepEqual(new Set(seen), new Set(TURN_SECONDS_CHOICES));
  assert.equal(seconds, TURN_SECONDS_CHOICES[0]);
  assert.equal(nextTurnTime(75), TURN_SECONDS_CHOICES[0], "a length not in the list");
});
