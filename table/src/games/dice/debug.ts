import { z } from "zod";
import { readSchema } from "../../schema.js";
import { publishTable, readTable, TABLE_UNCHANGED, withTable, type TableRecord } from "../../store.js";
import type { GameDebug } from "../types.js";
import { openingDice, playDice, previewDice } from "./engine.js";
import { diceLineup } from "./moves.js";
import { DICE_RULES, moveInputs, type DiceAction, type DiceRules, type DiceSettings } from "./schema.js";
import { diceActor, diceOf, diceRules, noteDiceWin } from "./state.js";

const debugBody = z.discriminatedUnion("type", [
  moveInputs.start.extend({ type: z.literal("start") }),
  moveInputs.roll.extend({ type: z.literal("roll") }),
  moveInputs.hold.extend({ type: z.literal("hold") }),
  moveInputs.score.extend({ type: z.literal("score") }),
]);

async function state(table: TableRecord) {
  const dice = diceOf(table);
  return {
    id: table.id,
    password: table.password,
    kind: "dice" as const,
    players: table.players.map((player) => ({
      id: player.id,
      name: player.name,
      seat: player.seat,
      isAdmin: player.id === table.adminId,
    })),
    rules: diceRules(dice),
    play: dice.play,
    log: dice.log,
    /** What each open box on the current card would score, and the box the app suggests, from the engine. */
    preview: dice.play?.phase === "playing" && dice.play.rollsLeft < 3 ? await previewDice(dice.play).catch(() => null) : null,
  };
}

/** The debug page plays for whoever is to act, and starts a game for everyone seated. */
async function play(tableId: string, action: z.infer<typeof debugBody>) {
  await withTable(tableId, async (table) => {
    const dice = diceOf(table);
    if (action.type === "start") {
      const lineup = diceLineup(table);
      if (lineup.length === 0) throw new Error("Seat a player first");
      const previous = dice.play;
      dice.play = await openingDice(lineup, diceRules(dice));
      if (previous) noteDiceWin(dice, previous, dice.play);
      return;
    }
    const who = diceActor(dice.play);
    if (!dice.play || !who) throw new Error("Start a game first");
    const previous = dice.play;
    const next = await playDice(previous, who, action as DiceAction);
    noteDiceWin(dice, previous, next);
    dice.play = next;
  });
  await publishTable(tableId);
}

/**
 * A dice debug table. The one at /dev/dice plays the rules in DEBUG_DICE_TABLE_RULES (na, the default,
 * sc or maxi). The Scandinavian and Maxi ones, at /dev/dice-sc and /dev/dice-maxi, always play theirs, so
 * all three rule sets can be tested side by side: DEBUG_DICE_SC_* and DEBUG_DICE_MAXI_* switch them on.
 */
function diceDebugFor(fixed: Exclude<DiceRules, "na"> | null): GameDebug<DiceSettings> {
  const suffix = fixed ? `_${fixed.toUpperCase()}` : "";
  return {
    path: fixed ? `dice-${fixed}` : "dice",
    envPrefix: `DEBUG_DICE${suffix}`,
    label: fixed ? `Dice debug (${fixed})` : "Dice debug",
    settings(read) {
      if (fixed) return { settings: { rules: fixed } };
      const rules = read("RULES") ?? "na";
      if (!(DICE_RULES as readonly string[]).includes(rules)) return { error: "DEBUG_DICE_TABLE_RULES must be na, sc or maxi." };
      return { settings: { rules: rules as DiceRules } };
    },
    page: dicePage,
    state,
    async repair(tableId) {
      if (!(await readTable(tableId))) throw new Error("Debug table missing");
      if (!fixed) return;
      // A table stored under other rules is switched to these, and its game under the old ones dropped.
      await withTable(tableId, async (table) => {
        const dice = diceOf(table);
        if (diceRules(dice) === fixed) return TABLE_UNCHANGED;
        dice.rules = fixed;
        dice.play = null;
      });
    },
    async reset(table) {
      const dice = diceOf(table);
      dice.play = null;
      dice.log = [];
    },
    routes(router, respond) {
      router.post("/:token/play", async (req, res) => {
        const body = readSchema(debugBody, req.body);
        if (!body) {
          res.status(400).json({ error: "Unknown action" });
          return;
        }
        await respond(res, (tableId) => play(tableId, body));
      });
    },
  };
}

export const diceDebugs = [diceDebugFor(null), diceDebugFor("sc"), diceDebugFor("maxi")];

function dicePage() {
  return `<!doctype html>
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Dice</title>
<style>
  :root { color-scheme: dark; }
  body { margin: 0; background: #0b1d19; color: #fafaf9; font: 14px/1.3 sans-serif; }
  main { max-width: 980px; margin: 0 auto; padding: 16px 16px 160px; }
  .top, .ops { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
  .top { justify-content: space-between; }
  .meta { color: #a8a29e; }
  .error { color: #fca5a5; min-height: 1.2em; }
  code { color: #f6d36b; }
  button, input { font: inherit; }
  button { background: #f6d36b; color: #1c1917; border: 0; border-radius: 999px; padding: 8px 14px; font-weight: 700; cursor: pointer; }
  button.ghost { background: #1c1917cc; color: #fafaf9; border: 1px solid #44403c; }
  input { background: #0c0a09; color: #fafaf9; border: 1px solid #44403c; border-radius: 8px; padding: 6px 8px; }
  .player { background: #111827ee; border: 1px solid #292524; border-radius: 12px; padding: 8px 10px; }
  .player.turn { border-color: #86e3c4; }
  .tray { display: flex; gap: 12px; margin: 14px 0; padding: 16px; border-radius: 18px; background: radial-gradient(ellipse at 50% 30%, #1d6b58, #0b2c25); border: 3px solid #6b4a26; }
  .die { width: 54px; height: 54px; border-radius: 12px; background: #fbf6ea; color: #201a2e; font-size: 28px; font-weight: 900; display: flex; align-items: center; justify-content: center; cursor: pointer; border: 3px solid transparent; }
  .die.held { border-color: #f6d36b; transform: translateY(-6px); }
  table { border-collapse: collapse; margin-top: 10px; width: 100%; }
  th, td { border-bottom: 1px solid #23302c; padding: 4px 8px; text-align: right; }
  th:first-child, td:first-child { text-align: left; }
  td.open { color: #73758b; }
  td.pick { color: #f6d36b; cursor: pointer; font-weight: 700; }
  .dock { position: fixed; left: 0; right: 0; bottom: 0; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: center; padding: 12px 16px; background: #0c0a09f2; border-top: 1px solid #292524; }
</style>
<main>
  <div class="top">
    <div id="info"></div>
    <form id="add" class="ops">
      <input name="name" placeholder="Name" maxlength="24" required style="width:120px">
      <button type="submit">Add player</button>
    </form>
  </div>
  <p class="error" id="error"></p>
  <div id="players" class="ops"></div>
  <p id="status"></p>
  <div id="tray" class="tray"></div>
  <div id="card"></div>
  <p id="log" class="meta"></p>
</main>
<div class="dock">
  <span id="actions" class="ops"></span>
  <button id="open" type="button">Open table</button>
  <button id="reset" class="ghost" type="button">Reset</button>
</div>
<script>
  const base = location.pathname.replace(/\\/$/, "");
  const error = document.getElementById("error");
  const UPPER = ["ones","twos","threes","fours","fives","sixes"];
  const LOWER = {
    na: ["threeKind","fourKind","fullHouse","smallStraight","largeStraight","fiveKind","chance"],
    sc: ["onePair","twoPairs","threeKind","fourKind","fullHouse","smallStraight","largeStraight","chance","fiveKind"],
    maxi: ["onePair","twoPairs","threePairs","threeKind","fourKind","fiveKind","fullHouse","villa","tower","smallStraight","largeStraight","fullStraight","chance","sixKind"],
  };
  let CATS = UPPER.concat(LOWER.na);
  let state = null;

  function send(path, body) {
    error.textContent = "";
    return fetch(base + path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body || {}),
    }).then(async (response) => {
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        error.textContent = payload.error || "Failed";
        return;
      }
      state = payload;
      draw();
    }).catch(() => { error.textContent = "Failed"; });
  }

  /** What a box would score, as the engine works it out for every rule set. */
  function score(category) {
    const value = state.preview && state.preview.scores[category];
    return value === undefined ? "?" : value;
  }

  function draw() {
    if (!state) return;
    const play = state.play;
    CATS = UPPER.concat(LOWER[state.rules] || LOWER.na);
    const info = document.getElementById("info");
    info.textContent = "";
    info.append("Table ", Object.assign(document.createElement("code"), { textContent: state.id }));
    info.append("  password ", Object.assign(document.createElement("code"), { textContent: state.password || "" }));
    const current = play && play.phase === "playing" ? play.players[play.turn] : null;
    const players = document.getElementById("players");
    players.textContent = "";
    for (const player of state.players) {
      const card = document.createElement("div");
      card.className = "player" + (current && current.id === player.id ? " turn" : "");
      const inGame = play && play.players.find((entry) => entry.id === player.id);
      const title = document.createElement("div");
      title.textContent = player.name + (player.isAdmin ? " · admin" : "") + (inGame ? " · " + (inGame.total || 0) : "");
      const ops = document.createElement("div");
      ops.className = "ops";
      for (const [label, path] of [["Remove", "/remove"], ["Admin", "/admin"]]) {
        const button = document.createElement("button");
        button.className = "ghost";
        button.type = "button";
        button.textContent = label;
        button.onclick = () => send(path, { playerId: player.id });
        ops.append(button);
      }
      card.append(title, ops);
      players.append(card);
    }
    document.getElementById("status").textContent = !play ? "no game" : play.phase === "over"
      ? "over · winners " + play.winners.map((id) => (play.players.find((p) => p.id === id) || {}).name).join(", ")
      : current.name + " to play · rolls left " + play.rollsLeft + (current.saved ? " · saved " + current.saved : "");
    document.getElementById("status").prepend("rules " + state.rules + " · ");
    const tray = document.getElementById("tray");
    tray.textContent = "";
    const rolled = play && play.rollsLeft < 3;
    (play ? play.dice : []).forEach((face, index) => {
      const die = document.createElement("div");
      die.className = "die" + (rolled && play.held[index] ? " held" : "");
      die.textContent = rolled ? face : "·";
      die.onclick = () => {
        if (!rolled || (play.rollsLeft === 0 && !(current && current.saved))) return;
        const held = play.held.map((value, at) => (at === index ? !value : value));
        send("/play", { type: "hold", held });
      };
      tray.append(die);
    });
    const card = document.getElementById("card");
    card.textContent = "";
    if (play) {
      const table = document.createElement("table");
      const head = document.createElement("tr");
      head.append(Object.assign(document.createElement("th"), { textContent: "Box" }));
      play.players.forEach((player) => head.append(Object.assign(document.createElement("th"), { textContent: player.name + (player.left ? " (left)" : "") })));
      table.append(head);
      for (const category of CATS) {
        const row = document.createElement("tr");
        row.append(Object.assign(document.createElement("td"), { textContent: category }));
        play.players.forEach((player, index) => {
          const cell = document.createElement("td");
          const value = player.scores[category];
          if (value !== undefined) cell.textContent = value;
          else if (current && index === play.turn && rolled) {
            cell.className = "pick";
            cell.textContent = score(category);
            cell.onclick = () => send("/play", { type: "score", category });
          } else cell.className = "open";
          row.append(cell);
        });
        table.append(row);
      }
      const total = document.createElement("tr");
      total.append(Object.assign(document.createElement("th"), { textContent: "Total" }));
      play.players.forEach((player) => total.append(Object.assign(document.createElement("th"), { textContent: player.total || 0 })));
      table.append(total);
      card.append(table);
    }
    const actions = document.getElementById("actions");
    actions.textContent = "";
    function action(label, run) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.onclick = run;
      actions.append(button);
    }
    if (current && (play.rollsLeft > 0 || current.saved)) action(play.rollsLeft > 0 ? "Roll" : "Roll (saved)", () => send("/play", { type: "roll" }));
    if (current && rolled) {
      // The box the app's hint points at.
      const best = state.preview && state.preview.suggested;
      if (best) action("Score " + best, () => send("/play", { type: "score", category: best }));
    }
    action(play && play.phase === "playing" ? "Restart game" : "Start game", () => send("/play", { type: "start" }));
    const log = state.log || [];
    document.getElementById("log").textContent = log.slice(-6).map((entry) => entry.scores.map((line) => line.name + " " + line.total).join(", ")).join(" · ");
  }

  async function refresh() {
    const response = await fetch(base + "/state");
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      error.textContent = payload.error || "Table is closed";
      return;
    }
    error.textContent = "";
    state = payload;
    draw();
  }

  document.getElementById("add").onsubmit = (event) => {
    event.preventDefault();
    const name = new FormData(event.target).get("name");
    send("/players", { name }).then(() => { event.target.reset(); });
  };
  document.getElementById("open").onclick = () => send("/open");
  document.getElementById("reset").onclick = () => {
    if (confirm("Clear every player and start a new game?")) send("/reset");
  };
  refresh();
  setInterval(refresh, 2000);
</script>`;
}
