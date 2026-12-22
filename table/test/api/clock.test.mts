/** The turn clocks of backgammon, Yatzy and Rummy: when time runs out, the server plays the turn. */
import assert from "node:assert/strict";
import test from "node:test";
import { db, phone, redis, tableWith } from "./helpers.mts";

type Phone = Awaited<ReturnType<typeof phone>>;

/** Moves the running clock's end to now, as if the time had passed, and has the server look at the table. */
async function runOut(tableId: string) {
  const moved = await db.query(
    "UPDATE tables SET record = jsonb_set(record, '{game,turn,deadline}', to_jsonb($2::bigint)) WHERE id = $1 AND record->'game'->'turn' IS NOT NULL",
    [tableId, Date.now() - 1],
  );
  assert.equal(moved.rowCount, 1, "a clock was running");
  await redis.publish("tables", tableId);
}

const left = (state: any) => (state.status.turnDeadline - state.serverNow) / 1000;

async function two(kind: string) {
  const { table, admin, others: [bob] } = await tableWith(["Bob"], { kind });
  const phones: [Phone, Phone] = [await phone(table, admin), await phone(table, bob!)];
  return { table, admin, bob: bob!, host: phones[0], guest: phones[1], of: (id: string) => (id === admin.id ? phones[0] : phones[1]) };
}

async function send(on: Phone, body: object, match: (state: any) => boolean) {
  const next = on.next("state", match);
  on.socket.emit("move", body);
  return next;
}

test("backgammon: the clock starts with two players, runs through the turn, and the server plays when it ends", async () => {
  const { table, host, guest, of } = await two("backgammon");
  let state = host.state.status.turnDeadline ? host.state : await host.next("state", (one) => one.status.turnDeadline != null);
  assert.equal(state.game.turnSeconds, 90);
  assert.ok(left(state) > 80 && left(state) <= 90);
  // The opening rolls, all by timeout, until someone starts.
  for (let i = 0; i < 20 && state.game.board.phase === "opening"; i += 1) {
    const rolls = state.game.board.rolls;
    const next = host.next("state", (one) => one.game.board.rolls > rolls);
    await runOut(table.gameId);
    state = await next;
  }
  assert.equal(state.game.board.phase, "roll");
  // Rolling does not buy more time: the checkers have to move on the same clock.
  const player = state.status.toAct[0];
  const rolled = await send(of(player), { type: "roll" }, (one) => one.game.board.rolls > state.game.board.rolls);
  assert.equal(rolled.game.board.phase, "move");
  assert.equal(rolled.status.turnDeadline, state.status.turnDeadline);
  const over = guest.next("state", (one) => one.status.toAct[0] !== player);
  await runOut(table.gameId);
  const passed = await over;
  assert.equal(passed.game.board.phase, "roll");
  assert.notDeepEqual(passed.game.board.points, rolled.game.board.points, "the checkers were moved");
  assert.ok(left(passed) > 80, "the next player has a full clock");
  // A double nobody answers is passed, and the one who offered wins.
  const offerer = passed.status.toAct[0];
  const offered = await send(of(offerer), { type: "double" }, (one) => one.game.board.phase === "offer");
  assert.notEqual(offered.status.toAct[0], offerer);
  const won = host.next("state", (one) => one.game.board.phase === "over");
  await runOut(table.gameId);
  const ended = await won;
  assert.equal(ended.game.log.length, 1);
  assert.equal(ended.status.turnDeadline, undefined);
});

test("Yatzy: running out of time scores the dice, holding a die buys no time, and playing alone has no clock", async () => {
  const { table, host, of, bob, guest } = await two("dice");
  assert.equal(host.state.status.turnDeadline, undefined, "no game yet");
  const started = await send(host, { type: "start" }, (one) => one.status.phase === "playing");
  assert.ok(left(started) > 80);
  const first = started.status.toAct[0];
  const rolled = await send(of(first), { type: "roll" }, (one) => one.game.play.rollsLeft === 2);
  const held = await send(of(first), { type: "hold", held: [true, false, false, false, false] }, (one) => one.game.play.held[0] === true);
  assert.equal(held.status.turnDeadline, started.status.turnDeadline);
  let next = host.next("state", (one) => one.status.toAct[0] !== first);
  await runOut(table.gameId);
  let state = await next;
  const scored = state.game.play.players.find((player: any) => player.id === first);
  assert.equal(Object.keys(scored.scores).length, 1);
  assert.deepEqual(state.game.play.dice, rolled.game.play.dice, "a player who rolled keeps those dice");
  // The other never rolls at all: they get one roll and a box.
  next = host.next("state", (one) => one.status.toAct[0] === first);
  await runOut(table.gameId);
  state = await next;
  assert.equal(state.game.play.rolls, 2);
  const alone = host.next("state", (one) => one.players.length === 1);
  guest.socket.emit("leave");
  assert.equal((await alone).status.turnDeadline, undefined, `nobody waits once ${bob.name} has left`);
});

test("Rummy: running out of time draws a tile", async () => {
  const { table, host } = await two("tiles");
  const started = await send(host, { type: "start" }, (one) => one.status.phase === "playing");
  assert.ok(left(started) > 110 && left(started) <= 120);
  const next = host.next("state", (one) => one.game.play.turns === started.game.play.turns + 1);
  await runOut(table.gameId);
  const drew = await next;
  assert.equal(drew.game.play.last.kind, "draw");
  assert.equal(drew.game.play.last.playerId, started.status.toAct[0]);
  assert.equal(drew.game.play.poolCount, started.game.play.poolCount - 1);
});

test("the admin sets the turn time or turns it off, a guest cannot, and a pause stops the clock", async () => {
  const { host, guest } = await two("tiles");
  await send(host, { type: "start" }, (one) => one.status.phase === "playing");
  guest.socket.emit("move", { type: "turnTime", seconds: 0 });
  assert.equal((await guest.next("error")).code, "not-admin");
  for (const seconds of [5, 1.5, 9999, -1]) {
    host.socket.emit("move", { type: "turnTime", seconds });
    assert.equal((await host.next("error")).code, "invalid", String(seconds));
  }
  const short = await send(host, { type: "turnTime", seconds: 30 }, (one) => one.game.turnSeconds === 30);
  assert.ok(left(short) > 25 && left(short) <= 30);
  const paused = guest.next("state", (one) => one.paused);
  host.socket.emit("pause", { paused: true });
  assert.equal((await paused).status.turnDeadline, undefined);
  const resumed = guest.next("state", (one) => !one.paused);
  host.socket.emit("pause", { paused: false });
  assert.ok(left(await resumed) > 25, "a full clock after the pause");
  const off = await send(host, { type: "turnTime", seconds: 0 }, (one) => one.game.turnSeconds === 0);
  assert.equal(off.status.turnDeadline, undefined);
});
