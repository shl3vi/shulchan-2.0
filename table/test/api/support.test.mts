import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { call, db, newIp } from "./helpers.mts";

const mail = () => `player-${randomUUID()}@example.com`;
const stored = async (email: string) =>
  (await db.query("SELECT name, category, message FROM support_messages WHERE email = $1 ORDER BY created_at", [email])).rows;

test("a support message is stored, without signing in", async () => {
  const email = mail();
  const sent = await call("/api/support", { body: { name: " Dana  Levi ", email: ` ${email} `, category: "bug", message: "The cards froze.\nTwice." } });
  assert.equal(sent.status, 201);
  assert.deepEqual(await stored(email), [{ name: "Dana Levi", category: "bug", message: "The cards froze.\nTwice." }]);
});

test("a message is kept as plain text whatever it says, up to its longest in any language", async () => {
  const email = mail();
  const messages = ["x'); DROP TABLE support_messages; --", "<img src=x onerror=alert(1)>", "א".repeat(2000), "漢".repeat(2000)];
  for (const message of messages) {
    assert.equal((await call("/api/support", { body: { name: "דנה", email, category: "complaint", message } })).status, 201);
  }
  assert.deepEqual((await stored(email)).map((row) => row.message), messages);
});

test("an incomplete or malformed message is refused and not stored", async () => {
  const email = mail();
  const good = { name: "Dana", email, category: "bug", message: "Hello" };
  const bad = [
    {}, { ...good, name: "  " }, { ...good, message: " \u0000 " }, { ...good, category: "spam" }, { ...good, extra: 1 },
    { ...good, message: "x".repeat(2001) }, { ...good, name: "x".repeat(81) }, { ...good, message: ["Hello"] },
    ...["nope", "a@b", "a b@c.de", "a\u0000@b.cd", "a@b.cd\nbcc:x@y.zz"].map((address) => ({ ...good, email: address })),
  ];
  for (const body of bad) {
    const refused = await call("/api/support", { body });
    assert.equal(refused.status, 400, JSON.stringify(body).slice(0, 80));
    assert.equal(refused.json.code, "invalid");
  }
  assert.deepEqual(await stored(email), []);
});

test("one address can send five in ten minutes, and mistakes don't count", async () => {
  const ip = newIp();
  const email = mail();
  const body = { name: "Dana", email, category: "suggestion", message: "More games" };
  assert.equal((await call("/api/support", { ip, body: { ...body, email: "nope" } })).status, 400);
  for (let i = 0; i < 5; i++) assert.equal((await call("/api/support", { ip, body })).status, 201);
  const refused = await call("/api/support", { ip, body });
  assert.equal(refused.status, 429);
  assert.equal(refused.json.code, "too-many");
  assert.equal((await stored(email)).length, 5);
  assert.equal((await call("/api/support", { body })).status, 201, "another address still can");
});
