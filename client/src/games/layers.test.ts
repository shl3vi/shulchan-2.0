import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

/**
 * Keeps every game split the same way, so a new renderer (a 3D table) can never change how a game
 * plays. See src/games/docs/README.md.
 *
 *   games/<game>/index.ts   the GameEntry, and nothing else at the top of the folder
 *   games/<game>/model/     the game without drawing: state, intents, hints. Plain .ts files
 *   games/<game>/screens/   drawing only. Reads the model, sends intents through it
 *   <engine>/src/rules.ts   the one copy of the rules, imported by the engine and, as
 *                           "@rules/<game>", by the game's model and nothing else in the app
 */

/**
 * Games from before this split. The list can only shrink: the test fails when a game here already
 * has the new layout. Never add a game to it. A new game starts with model/ and screens/.
 */
const NOT_YET_SPLIT = new Set(["poker", "dice", "tiles"]);

/** Folders under games/ that are not games. */
const NOT_GAMES = new Set(["docs"]);

const here = dirname(fileURLToPath(import.meta.url));
const src = resolve(here, "..");
const client = resolve(src, "..");

function sourceFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.ts$/.test(name) ? [path] : [];
  });
}

/** Every module a file names: packages as written, the app's own modules as paths under src. */
function importsOf(file: string) {
  const text = readFileSync(file, "utf8");
  const found = new Set<string>();
  const pattern = /(?:from\s+|import\s*\(\s*|import\s+|require\s*\(\s*)["']([^"']+)["']/g;
  for (const match of text.matchAll(pattern)) {
    const spec = match[1]!;
    if (spec.startsWith("@/")) found.add(spec.slice(2));
    else if (spec.startsWith(".")) found.add(relative(src, resolve(dirname(file), spec)));
    else found.add(`pkg:${spec}`);
  }
  return [...found];
}

function games() {
  return readdirSync(here).filter((name) => statSync(join(here, name)).isDirectory() && !NOT_GAMES.has(name));
}

function splitGames() {
  return games().filter((game) => !NOT_YET_SPLIT.has(game));
}

/** The "@rules/<game>" paths in tsconfig.json, as game -> rules file. */
function rulesPaths() {
  const tsconfig = JSON.parse(readFileSync(join(client, "tsconfig.json"), "utf8"));
  const paths: Record<string, string[]> = tsconfig.compilerOptions?.paths ?? {};
  const found = new Map<string, string>();
  for (const [alias, targets] of Object.entries(paths)) {
    if (!alias.startsWith("@rules/")) continue;
    found.set(alias.slice("@rules/".length), resolve(client, targets[0]!));
  }
  return found;
}

const isRules = (spec: string) => spec.startsWith("pkg:@rules/");

/** What a screen may not reach: the rules, and the connection to the server. */
function screenProblem(spec: string) {
  if (isRules(spec)) return "a screen imports the rules. Read them through the model";
  if (spec === "game/GameSession" || spec === "game/api" || spec === "pkg:socket.io-client") {
    return "a screen talks to the server. Send intents through the model";
  }
  return null;
}

const DRAWING = [/^pkg:react-native/, /^pkg:expo-/, /^pkg:three/, /^pkg:@react-three\//, /^pkg:@expo\//, /^pkg:@shopify\//];

/** What the model may not reach: anything that draws, plays sound or belongs to a screen. */
function modelProblem(spec: string, game: string) {
  if (DRAWING.some((pattern) => pattern.test(spec))) return "the model imports a drawing library";
  if (/^(ui|table|media|ads|assets)\//.test(spec) || spec === "game/sfx") return "the model imports UI, media or sound";
  if (spec.startsWith(`games/${game}/screens`)) return "the model imports a screen";
  if (/\.(png|jpe?g|svg|mp3|wav|ttf|otf)$/.test(spec)) return "the model loads an asset";
  return null;
}

test("every game has the same layout: index.ts, model/ and screens/", () => {
  const broken: string[] = [];
  for (const game of games()) {
    const folder = join(here, game);
    const split = existsSync(join(folder, "model")) && existsSync(join(folder, "screens"));
    if (NOT_YET_SPLIT.has(game)) {
      if (split) broken.push(`${game} is split now. Remove it from NOT_YET_SPLIT`);
      continue;
    }
    for (const part of ["index.ts", "model", "screens"]) {
      if (!existsSync(join(folder, part))) broken.push(`games/${game}/${part} is missing`);
    }
    for (const name of readdirSync(folder)) {
      if (!["index.ts", "model", "screens"].includes(name)) {
        broken.push(`games/${game}/${name} belongs in model/ or screens/`);
      }
    }
  }
  assert.deepEqual(broken, []);
});

test("screens only draw, and the model never draws", () => {
  const broken: string[] = [];
  for (const game of splitGames()) {
    for (const file of sourceFiles(join(here, game, "screens"))) {
      for (const spec of importsOf(file)) {
        const reason = screenProblem(spec);
        if (reason) broken.push(`${relative(src, file)} -> ${spec} (${reason})`);
      }
    }
    for (const file of sourceFiles(join(here, game, "model"))) {
      if (file.endsWith(".tsx")) broken.push(`${relative(src, file)} (the model has no JSX. Use a .ts file)`);
      for (const spec of importsOf(file)) {
        const reason = modelProblem(spec, game);
        if (reason) broken.push(`${relative(src, file)} -> ${spec} (${reason})`);
      }
    }
  }
  assert.deepEqual(broken, []);
});

test("only a game's model imports its rules", () => {
  const broken: string[] = [];
  for (const file of sourceFiles(src)) {
    const from = relative(src, file);
    for (const spec of importsOf(file)) {
      if (!isRules(spec)) continue;
      const game = spec.slice("pkg:@rules/".length);
      if (!from.startsWith(`games/${game}/model/`)) broken.push(`${from} -> ${spec.slice(4)}`);
    }
  }
  assert.deepEqual(broken, [], "Only games/<game>/model/ may import @rules/<game>");
});

test("every split game shares one rules file with its engine", () => {
  const rules = rulesPaths();
  const broken: string[] = [];
  for (const game of splitGames()) {
    if (!rules.has(game)) broken.push(`tsconfig.json has no "@rules/${game}" path to the engine's rules`);
  }
  for (const [game, file] of rules) {
    if (!games().includes(game)) broken.push(`"@rules/${game}" names no game folder`);
    if (!existsSync(file)) {
      broken.push(`"@rules/${game}" points at ${relative(client, file)}, which does not exist`);
      continue;
    }
    const engineMain = join(dirname(file), "index.ts");
    if (!existsSync(engineMain) || !/from\s+["']\.\/rules\.js["']/.test(readFileSync(engineMain, "utf8"))) {
      broken.push(`${relative(client, engineMain)} must run the same rules file, ./rules.js`);
    }
  }
  assert.deepEqual(broken, []);
});

test("rules files import nothing and roll no dice of their own", () => {
  const broken: string[] = [];
  for (const [game, file] of rulesPaths()) {
    if (!existsSync(file)) continue;
    const text = readFileSync(file, "utf8");
    if (/^\s*import\s|\brequire\s*\(|\bimport\s*\(/m.test(text)) {
      broken.push(`${game}: rules import something. The app and the engine must both be able to run them as they are`);
    }
    for (const [pattern, what] of [
      [/\bMath\.random\b/, "Math.random"],
      [/\bDate\.now\b|\bnew Date\b/, "the clock"],
      [/\bprocess\./, "process"],
    ] as const) {
      if (pattern.test(text)) broken.push(`${game}: rules use ${what}. Pass it in, as the engine passes the dice`);
    }
  }
  assert.deepEqual(broken, []);
});

test("no game keeps its own copy of a rule", () => {
  const broken: string[] = [];
  for (const [game, file] of rulesPaths()) {
    if (!existsSync(file) || !existsSync(join(here, game))) continue;
    const ruleNames = new Set(
      [...readFileSync(file, "utf8").matchAll(/export\s+(?:async\s+)?(?:function|const|let|class)\s+(\w+)/g)].map((m) => m[1]!),
    );
    for (const own of sourceFiles(join(here, game))) {
      const text = readFileSync(own, "utf8");
      // Functions and classes only: a local value may share a rule's name (`const actor = ...`).
      const defined = /(?:^|\n)\s*(?:export\s+)?(?:(?:async\s+)?function\s+(\w+)|class\s+(\w+)|const\s+(\w+)\s*=\s*(?:async\s*)?(?:\([^)]*\)|\w+)\s*=>)/g;
      for (const match of text.matchAll(defined)) {
        const name = match[1] ?? match[2] ?? match[3]!;
        if (ruleNames.has(name)) broken.push(`${relative(src, own)} defines ${name}, a rule. Import it from @rules/${game}`);
      }
    }
  }
  assert.deepEqual(broken, []);
});
