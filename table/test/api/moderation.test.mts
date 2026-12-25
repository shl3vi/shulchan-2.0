import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { call, join, openTable, phone, signedInHost, tableWith, waitFor } from "./helpers.mts";

/** The same value run.mts gives the table service. */
const TOKEN = "api-test-moderation-token-0123456789abcdef";
const admin = (path: string, body: unknown, token = TOKEN) =>
  call(`/moderation${path}`, { body, headers: { authorization: `Bearer ${token}` } });

test("the moderation routes don't exist without the right token", async () => {
  for (const token of ["", "wrong-token-of-a-decent-length-000000000", `${TOKEN}x`]) {
    const response = await call("/moderation/bans", { body: { kind: "device", value: randomUUID() }, headers: token ? { authorization: `Bearer ${token}` } : {} });
    assert.equal(response.status, 404, token);
  }
});

test("an admin can take a device's seat; the table gets a new password and the socket is told", async () => {
  const { table, others } = await tableWith(["Rude"]);
  const rude = others[0]!;
  const seat = await phone(table, rude);
  const kicked = waitFor(seat.socket, "kicked");
  const removed = await admin(`/tables/${table.gameId}/remove`, { deviceId: rude.personKey });
  assert.equal(removed.status, 200);
  assert.equal(removed.json.removed, 1);
  await kicked;
  const again = await call(`/api/games/${table.gameId}/join`, { body: { name: "Rude", password: table.password, personKey: randomUUID() } });
  assert.equal(again.status, 403, "the old password no longer works");
  assert.equal((await admin(`/tables/NOPE00/remove`, { deviceId: rude.personKey })).status, 404);
  assert.equal((await admin(`/tables/${table.gameId}/remove`, { deviceId: "nope" })).status, 400);
});

test("an admin can close a table, and everyone there hears why", async () => {
  const { table, admin: host } = await tableWith([]);
  const seat = await phone(table, host);
  const closed = waitFor(seat.socket, "closed");
  assert.equal((await admin(`/tables/${table.gameId}/close`, {})).status, 200);
  assert.deepEqual(await closed, { reason: "moderated" });
  assert.equal((await admin(`/tables/${table.gameId}/close`, {})).status, 404);
});

test("a banned device leaves its tables and can't sit down again, until the ban is lifted", async () => {
  const { table, others } = await tableWith(["Banned"]);
  const banned = others[0]!;
  const seat = await phone(table, banned);
  const kicked = waitFor(seat.socket, "kicked");
  const response = await admin("/bans", { kind: "device", value: banned.personKey.toUpperCase(), note: "Abuse on camera", by: "admin@example.com" });
  assert.equal(response.status, 200);
  assert.equal(response.json.seats, 1);
  await kicked;

  const fresh = await openTable();
  const refused = await call(`/api/games/${fresh.gameId}/join`, { body: { name: "Again", password: fresh.password, personKey: banned.personKey } });
  assert.equal(refused.status, 403);
  assert.equal(refused.json.code, "banned");

  assert.equal((await admin("/bans/remove", { kind: "device", value: banned.personKey })).json.removed, true);
  await join(fresh, "Again", { personKey: banned.personKey });
});

test("a banned account's tables close, it is signed out, and it can't open a table", async () => {
  const opened = await openTable();
  const host = await join(opened, "Host", { adminSecret: opened.adminSecret });
  const seat = await phone(opened, host);
  const closed = waitFor(seat.socket, "closed");
  const response = await admin("/bans", { kind: "account", value: opened.host.email.toUpperCase() });
  assert.equal(response.status, 200);
  assert.equal(response.json.tables, 1);
  assert.deepEqual(await closed, { reason: "moderated" });
  assert.equal((await call("/auth/host", { headers: opened.host.auth })).status, 401, "signed out");

  const back = await signedInHost(opened.host.email);
  const refused = await call("/api/games", { body: { kind: "poker", smallBlind: 5, buyIn: 500 }, headers: back.auth });
  assert.equal(refused.status, 403);
  assert.equal(refused.json.code, "banned");

  await admin("/bans/remove", { kind: "account", value: opened.host.email });
  assert.equal((await call("/api/games", { body: { kind: "poker", smallBlind: 5, buyIn: 500 }, headers: back.auth })).status, 201);
});

test("an admin's switch reaches the app's config at once", async () => {
  const flags = async () => (await call("/api/config")).json.flags;
  assert.deepEqual(await flags(), { iphoneWebHost: true });
  assert.equal((await call("/moderation/flags", { body: { name: "iphoneWebHost", on: false } })).status, 404, "not without the token");
  assert.equal((await admin("/flags", { name: "nope", on: false })).status, 400);
  assert.equal((await admin("/flags", { name: "iphoneWebHost", on: false, by: "admin@example.com" })).status, 200);
  assert.deepEqual(await flags(), { iphoneWebHost: false });
  assert.equal((await admin("/flags", { name: "iphoneWebHost", on: true })).status, 200);
  assert.deepEqual(await flags(), { iphoneWebHost: true });
});
