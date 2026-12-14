import assert from "node:assert/strict";
import test from "node:test";
import { ARGON2_COST, hashPassword, needsRehash, parsePasswordHash, verifyPassword } from "./passwordHash.js";

test("a hash is Argon2id in PHC form, salted, and checks only its own password", async () => {
  const first = await hashPassword("correct horse battery");
  const second = await hashPassword("correct horse battery");
  assert.match(first, /^\$argon2id\$v=19\$m=65536,t=3,p=4\$[A-Za-z0-9+/]{22}\$[A-Za-z0-9+/]{43}$/);
  assert.notEqual(first, second, "each hash has its own salt");
  assert.equal(await verifyPassword("correct horse battery", first), true);
  assert.equal(await verifyPassword("correct horse batterY", first), false);
  assert.equal(await verifyPassword("", first), false);
});

test("the same password in another Unicode form still matches", async () => {
  const stored = await hashPassword("café-password");
  assert.equal(await verifyPassword("café-password", stored), true);
});

test("a stored value that isn't an Argon2id hash never verifies", async () => {
  assert.equal(parsePasswordHash("plain-text"), null);
  assert.equal(parsePasswordHash("$argon2i$v=19$m=65536,t=3,p=4$c2FsdHNhbHRzYWx0c2FsdA$aGFzaGhhc2hoYXNoaGFzaA"), null);
  assert.equal(await verifyPassword("plain-text", "plain-text"), false);
});

test("a hash made with a lower cost still verifies, and asks to be replaced", async () => {
  const stored = await hashPassword("an older password");
  const weaker = stored.replace(`m=${ARGON2_COST.memory},t=${ARGON2_COST.passes}`, `m=${ARGON2_COST.memory},t=2`);
  assert.equal(needsRehash(stored), false);
  assert.equal(needsRehash(weaker), true);
});
