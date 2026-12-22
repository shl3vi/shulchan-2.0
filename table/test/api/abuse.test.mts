/** What one person can do to a table, or to the service, by asking again and again. */
import assert from "node:assert/strict";
import test from "node:test";
import { call, db, join, newIp, openTable, phone, rawSocket, tableWith, waitFor } from "./helpers.mts";

test("one device has one seat: joining again gives back the same one", async () => {
  const table = await openTable();
  const first = await join(table, "Dana");
  const again = await join(table, "Dana again", { personKey: first.personKey.toUpperCase() });
  assert.equal(again.id, first.id);
  assert.equal(again.secret, first.secret);
  const many = await Promise.all(Array.from({ length: 8 }, () => join(table, "Dana", { personKey: first.personKey })));
  assert.ok(many.every((seat) => seat.id === first.id));
  const other = await join(table, "Noa");
  assert.notEqual(other.id, first.id);
  const seen = await phone(table, other);
  assert.deepEqual(seen.state.players.map((player: { name: string }) => player.name), ["Dana", "Noa"]);
});

test("a device that left can sit down again, in a new seat", async () => {
  const { table, others } = await tableWith(["Dana"]);
  const seat = await phone(table, others[0]!);
  seat.socket.emit("leave");
  await waitFor(seat.socket, "kicked");
  const back = await join(table, "Dana", { personKey: others[0]!.personKey });
  assert.notEqual(back.id, others[0]!.id);
});

test("a seat keeps its five newest connections, and the game still works on them", async () => {
  const { table, admin, others } = await tableWith(["Dana"]);
  const phones: Awaited<ReturnType<typeof phone>>[] = [];
  for (let i = 0; i < 12; i += 1) phones.push(await phone(table, others[0]!));
  await new Promise((resolve) => setTimeout(resolve, 300));
  assert.deepEqual(phones.map((one) => one.socket.connected), [...Array(7).fill(false), ...Array(5).fill(true)]);
  const host = await phone(table, admin);
  const paused = phones[11]!.next("state", (state) => state.paused === true);
  host.socket.emit("pause", { paused: true });
  await paused;
});

test("a seat that keeps reconnecting is stopped, and nobody else is", async () => {
  const { table, admin, others } = await tableWith(["Dana"]);
  const auth = { gameId: table.gameId, playerId: others[0]!.id, playerSecret: others[0]!.secret };
  const answers = await Promise.all(Array.from({ length: 45 }, () => {
    const socket = rawSocket(auth);
    return new Promise<string>((resolve) => {
      socket.once("error", (error: { code: string }) => resolve(error.code));
      socket.once("state", () => resolve("in"));
      // Let in, then dropped for a newer one before its first update.
      socket.once("disconnect", () => resolve("in"));
    });
  }));
  assert.equal(answers.filter((answer) => answer === "in").length, 30);
  assert.equal(answers.filter((answer) => answer === "too-many").length, 15);
  await phone(table, admin);
});

test("an address that keeps knocking without a seat is turned away before the table is read", async () => {
  const ip = newIp();
  const knock = async () => {
    const socket = rawSocket({ gameId: "NOPE00", playerId: "x", playerSecret: "x" }, ip);
    return (await waitFor(socket, "error")).code;
  };
  for (let i = 0; i < 6; i += 1) assert.deepEqual(new Set(await Promise.all(Array.from({ length: 10 }, knock))), new Set(["not-seated"]));
  await new Promise((resolve) => setTimeout(resolve, 100));
  assert.equal(await knock(), "too-many");
  const elsewhere = rawSocket({ gameId: "NOPE00", playerId: "x", playerSecret: "x" });
  assert.equal((await waitFor(elsewhere, "error")).code, "not-seated");
});

test("one person's reports on the same person stop being stored after three a day, even all at once", async () => {
  const { table, admin, others: [bob, dana] } = await tableWith(["Bob", "Dana"]);
  const report = (from: typeof admin, about: typeof admin, reason = "camera") =>
    call(`/api/games/${table.gameId}/report`, { body: { playerId: from.id, secret: from.secret, targetId: about.id, reason } });
  const stored = async (about: typeof admin) =>
    Number((await db.query("SELECT count(*) FROM reports WHERE reported_key = $1", [about.personKey])).rows[0].count);

  const sent = await Promise.all(Array.from({ length: 20 }, () => report(admin, bob!)));
  assert.ok(sent.every((answer) => answer.status === 200));
  assert.equal(await stored(bob!), 3);
  // Leaving and coming back is still the same person.
  const seat = await phone(table, admin);
  seat.socket.emit("leave");
  await waitFor(seat.socket, "kicked");
  const back = await join(table, "Admin", { personKey: admin.personKey });
  assert.deepEqual((await report(back, bob!)).json, { ok: true, already: true });
  assert.equal(await stored(bob!), 3);
  // Someone else's report, and a report on someone else, still count.
  assert.deepEqual((await report(dana!, bob!)).json, { ok: true });
  assert.deepEqual((await report(back, dana!)).json, { ok: true });
  assert.equal(await stored(bob!), 4);
  assert.equal(await stored(dana!), 1);
});

/** Plays the hand to its end with whoever is to act doing `action`, or checking when nothing is owed. */
async function finishHand(phones: Awaited<ReturnType<typeof phone>>[], admin: Awaited<ReturnType<typeof phone>>, action: string) {
  for (let guard = 0; guard < 40; guard += 1) {
    const state = admin.state;
    if (state.status.phase !== "playing") return;
    const actor = phones.find((one) => one.state.you?.id === state.status.toAct[0]);
    if (!actor) return;
    const legal: string[] = actor.state.game.hand.legalActions;
    const next = admin.next("state", (after) => after.status.toAct[0] !== state.status.toAct[0] || after.game.round !== state.game.round || after.status.phase !== "playing");
    actor.socket.emit("move", { type: "act", action: legal.includes(action) ? action : legal.includes("check") ? "check" : "fold" });
    await next;
  }
}

test("poker: leaving and coming back gives the chips they left with, not a new stack", async () => {
  const { table, admin, others: [bob] } = await tableWith(["Bob"]);
  const adminPhone = await phone(table, admin);
  let bobPhone = await phone(table, bob!);
  adminPhone.socket.emit("move", { type: "settings", rebuy: "off" });
  await adminPhone.next("state", (state) => state.game.rebuy === "off");
  const dealt = [adminPhone, bobPhone].map((one) => one.next("state", (state) => state.status.phase === "playing"));
  adminPhone.socket.emit("move", { type: "deal" });
  await Promise.all(dealt);
  await finishHand([adminPhone, bobPhone], adminPhone, "fold");
  const before = adminPhone.state.game.seats[bob!.id];
  assert.notEqual(before.stack, 500, "a blind changed hands");

  bobPhone.socket.emit("leave");
  await waitFor(bobPhone.socket, "kicked");
  const back = await join(table, "Bob", { personKey: bob!.personKey });
  bobPhone = await phone(table, back);
  assert.equal(bobPhone.state.game.seats[back.id].stack, before.stack);
  assert.equal(bobPhone.state.game.seats[back.id].bought, 500);
  // Someone new still gets the full buy-in.
  const noa = await join(table, "Noa");
  assert.equal((await phone(table, noa)).state.game.seats[noa.id].stack, 500);
});

test("poker: leaving mid-hand waits for that hand, then gives back what was left after it", async () => {
  const { table, admin, others: [bob, dana] } = await tableWith(["Bob", "Dana"]);
  const phones = [await phone(table, admin), await phone(table, bob!), await phone(table, dana!)];
  const [adminPhone] = phones as [Awaited<ReturnType<typeof phone>>];
  const seats = [admin, bob!, dana!];
  const dealt = phones.map((one) => one.next("state", (state) => state.status.phase === "playing"));
  adminPhone.socket.emit("move", { type: "deal" });
  await Promise.all(dealt);
  // Whoever has a blind out, is not the admin, and is not to act: they leave with chips in the pot.
  const state = adminPhone.state;
  const index = seats.findIndex((seat) => seat.id !== admin.id && state.game.seats[seat.id].betSize > 0 && state.status.toAct[0] !== seat.id);
  assert.ok(index > 0);
  const leaver = seats[index]!;
  const put = state.game.seats[leaver.id].betSize;
  const heard = adminPhone.next("state");
  phones[index]!.socket.emit("leave");
  await heard;
  const early = await call(`/api/games/${table.gameId}/join`, { body: { name: "Again", password: table.password, personKey: leaver.personKey } });
  assert.equal(early.status, 409);
  assert.equal(early.json.code, "hand-open");
  await finishHand(phones.filter((_, at) => at !== index), adminPhone, "call");
  const back = await join(table, "Again", { personKey: leaver.personKey });
  const seen = await phone(table, back);
  assert.equal(seen.state.game.seats[back.id].stack, 500 - put);
});

test("poker: someone who went broke comes back broke, and can only play again by a rebuy", async () => {
  const { table, admin, others: [bob] } = await tableWith(["Bob"], { kind: "poker", smallBlind: 5, buyIn: 10 });
  const people = [admin, bob!];
  let phones = [await phone(table, admin), await phone(table, bob!)];
  let broke = -1;
  // A buy-in of one big blind puts both all in, so a hand that is not split leaves one of them with nothing.
  for (let hand = 0; hand < 12 && broke < 0; hand += 1) {
    const dealt = phones[0]!.next("state", (state) => state.game.lastWinners.length > 0 || state.status.phase === "playing");
    phones[0]!.socket.emit("move", { type: "deal" });
    await dealt;
    await finishHand(phones, phones[0]!, "call");
    broke = people.findIndex((seat) => phones[0]!.state.game.seats[seat.id].stack === 0);
  }
  assert.ok(broke >= 0, "somebody lost everything");
  const keeper = phones[1 - broke]!;
  phones[broke]!.socket.emit("leave");
  await waitFor(phones[broke]!.socket, "kicked");
  const back = await join(table, "Back", { personKey: people[broke]!.personKey });
  const seat = await phone(table, back);
  assert.equal(seat.state.game.seats[back.id].stack, 0);
  const bought = keeper.next("state", (state) => state.game.seats[back.id]?.stack === 10);
  seat.socket.emit("move", { type: "rebuy", amount: 10 });
  assert.equal((await bought).game.seats[back.id].bought, 20);
  phones = [];
});
