import assert from "node:assert/strict";
import { test } from "node:test";
import { HEALTH_FRESH_MS, sharedCheck } from "./health.js";

test("a flood of health checks asks the database once, and a later one asks again", async () => {
  let clock = 1000;
  let asked = 0;
  const health = sharedCheck(async () => (asked += 1), () => clock);
  assert.deepEqual(await Promise.all(Array.from({ length: 50 }, health)), Array(50).fill(1));
  clock += HEALTH_FRESH_MS - 1;
  assert.equal(await health(), 1);
  clock += 1;
  assert.equal(await health(), 2);
});
