import assert from "node:assert/strict";
import test from "node:test";
import { call, nothing, phone, tableWith } from "./helpers.mts";

test("dice: a Yatzy table seats six, all of whom play", async () => {
  const { table } = await tableWith(["B", "C", "D", "E", "F"], { kind: "dice" });
  const seventh = await call(`/api/games/${table.gameId}/join`, { body: { name: "G", password: table.password, personKey: crypto.randomUUID() } });
  assert.equal(seventh.status, 400);
  assert.equal(seventh.json.code, "table-full");
});

test("dice: a second start while the new game waits for its first roll changes nothing and refuses nothing", async () => {
  const { table, admin, others: [bob] } = await tableWith(["Bob"], { kind: "dice" });
  const adminPhone = await phone(table, admin);
  const bobPhone = await phone(table, bob);

  // Bob starts; a second "Play again" from Bob or from the admin lands on the game just started.
  const started = bobPhone.next("state", (state) => state.game.play?.phase === "playing");
  bobPhone.socket.emit("move", { type: "start" });
  const game = (await started).game.play;
  bobPhone.socket.emit("move", { type: "start" });
  adminPhone.socket.emit("move", { type: "start" });
  await Promise.all([nothing(bobPhone.socket, "error"), nothing(adminPhone.socket, "error"), nothing(bobPhone.socket, "state")]);

  // Once the game is under way, Bob still cannot restart it, and is not told off for trying.
  const afterRoll = (state: any) => state.game.play?.rolls === game.rolls + 1;
  const rolled = Promise.all([adminPhone.next("state", afterRoll), bobPhone.next("state", afterRoll)]);
  adminPhone.socket.emit("move", { type: "roll" });
  await rolled;
  bobPhone.socket.emit("move", { type: "start" });
  await Promise.all([nothing(bobPhone.socket, "error"), nothing(bobPhone.socket, "state")]);

  // The admin's restart from the menu still starts over.
  const restarted = adminPhone.next("state", (state) => state.game.play?.rolls === 0);
  adminPhone.socket.emit("move", { type: "start" });
  await restarted;
});

test("dice: the win log marks who left before the end", async () => {
  const { table, admin, others: [bob] } = await tableWith(["Bob"], { kind: "dice" });
  const adminPhone = await phone(table, admin);
  const started = adminPhone.next("state", (state) => state.game.play?.phase === "playing");
  adminPhone.socket.emit("move", { type: "start" });
  await started;
  // Bob leaves; the admin plays the game out alone.
  const bobPhone = await phone(table, bob);
  const gone = adminPhone.next("state", (state) => state.game.play?.players.some((player: { left?: boolean }) => player.left));
  bobPhone.socket.emit("leave");
  await gone;
  for (let turn = 0; turn < 13; turn += 1) {
    const rolled = adminPhone.next("state", (state) => state.game.play?.rollsLeft === 2);
    adminPhone.socket.emit("move", { type: "roll" });
    const play = (await rolled).game.play;
    const me = play.players.find((player: { id: string }) => player.id === admin.id);
    const open = ["ones", "twos", "threes", "fours", "fives", "sixes", "threeKind", "fourKind", "fullHouse", "smallStraight", "largeStraight", "fiveKind", "chance"].find((box) => me.scores[box] === undefined);
    const scored = adminPhone.next("state", (state) => Object.keys(state.game.play.players.find((p: { id: string }) => p.id === admin.id).scores).length === turn + 1);
    adminPhone.socket.emit("move", { type: "score", category: open });
    await scored;
  }
  const entry = adminPhone.state.game.log.at(-1);
  assert.deepEqual(entry.winners, ["Admin"]);
  assert.deepEqual(entry.scores.find((line: { name: string }) => line.name === "Bob"), { name: "Bob", total: 0, left: true });
  assert.equal(entry.scores.find((line: { name: string }) => line.name === "Admin").left, undefined);
});
