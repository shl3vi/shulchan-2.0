# Game layers

Each game in the app is split the same way, so the way a game looks can change completely (a 3D
table, say) without changing how it plays. This folder explains the split. The rules here are not
only advice: `src/games/layers.test.ts` checks them in CI and fails the build, and ESLint flags the
same imports in the editor.

- [Diagrams of the split](./separation.html) (open it in a browser)
- [Adding a game](./adding-a-game.md)
- [Adding a renderer (3D)](./adding-a-renderer.md)

## The layers

```
  ┌──────────────────────────┐   ┌──────────────────────────┐
  │ screens/  2D (today)      │   │ screens/  3D (later)     │   draws, animates, plays sound
  └─────────────┬─────────────┘   └─────────────┬────────────┘
     intents ↓  │  ↑ view                       │
  ┌─────────────┴───────────────────────────────┴────────────┐
  │ model/   useBackgammon(): board, who acts, legal moves,  │   no drawing
  │          selection, dispatch(intent), what changed       │
  └─────────────┬──────────────────────────────┬─────────────┘
       imports  │                              │ socket ("move" event)
  ┌─────────────┴──────────────┐   ┌───────────┴──────────────┐
  │ @rules/backgammon          │◄──┤ table service → engine   │   the engine imports the
  │ = backgammon-engine/src/   │   │ rolls the dice, checks   │   same rules.ts and has
  │   rules.ts (the one copy)  │   │ every move, decides      │   the last word
  └────────────────────────────┘   └──────────────────────────┘
```

| Layer | Folder | Does | Must not |
|---|---|---|---|
| Rules | `<game>-engine/src/rules.ts`, imported as `@rules/<game>` | Legal moves, playing a move, scoring, who acts next | Import anything (no Node, no React), use `Math.random`, the clock or `process`. Randomness is passed in |
| Model | `games/<game>/model/` | Holds the server's state, runs the rules for hints and an instant preview, takes intents through one `dispatch`, reports what changed | Draw, play sounds, import `react-native`, Expo UI, `three`, `@/ui`, `@/table`, `@/media`, `@/game/sfx` or a screen. Files are `.ts`, never `.tsx` |
| Screens | `games/<game>/screens/` | Draw the model, turn taps into intents, animate and play sounds from the model's change reports | Import `@rules/*`, `@/game/GameSession`, `@/game/api` or `socket.io-client` |
| Entry | `games/<game>/index.ts` | The `GameEntry` for the registry | Anything else at the top of the folder |

Only a game's own `model/` may import `@rules/<game>`. Nothing else in the app may.

The engine stays the judge. The model runs the same rules only to show what is legal and to land
a checker before the server answers. The server's board then replaces the preview. Because both
sides run one file, a preview and the engine can disagree only when the board changed on the server
in the meantime.

## Backgammon, as the example

| File | Layer |
|---|---|
| `backgammon-engine/src/rules.ts` | Rules. `apply(game, color, action, rollDie)`, `legalMoves`, `previewMove`, `actor`, `checkers` |
| `backgammon-engine/src/index.ts` | The engine service. Passes real dice: `() => randomInt(1, 7)` |
| `model/useBackgammon.ts` | The model hook. Returns the board, `legal`, `canRoll`, `canAnswer`, `selected`, `dispatch`, the players and the table around the game. Calls `onChange(BoardChange)` for each new board |
| `model/board.ts` | Reading a board for any renderer: `checkers`, `seenMove`, and the types |
| `model/view.ts` | Backgammon's part of the table snapshot |
| `model/errors.ts` | The engine's refusal codes and their words |
| `screens/BackgammonScreen.tsx` | The 2D table. Video, menus, the dice cup, sounds |
| `screens/BackgammonBoard.tsx` | The 2D board. Draws the `legal` moves it is given |

An intent is one of the engine's actions or `restart`:

```ts
type BackgammonIntent =
  | { type: "roll" }
  | { type: "move"; from: number | "bar"; to: number | "off"; die: number }
  | { type: "double" }
  | { type: "answer"; accept: boolean }
  | { type: "restart" };
```

## Every game

| Game | Shared rules | Model hook | What the model gives a screen |
|---|---|---|---|
| Backgammon | `backgammon-engine/src/rules.ts` | `useBackgammon` | Board, legal moves, selection, an instant preview of a move |
| Dice | `dice-engine/src/rules.ts` | `useDice` | Game, kept dice, the picked box and its points, the ranking. `model/card.ts` reads a scorecard: box scores, totals, the best open box |
| Tiles | `tiles-engine/src/rules.ts` | `useTiles` | Sets and rack as arranged, whether the arrangement is a legal play (`checkDraft`, the engine's own check), the picked-up tiles. `model/rack.ts` sorts the rack and orders a set |
| Poker | none (`NO_SHARED_RULES`) | `usePoker` | The hand, whose turn and the time left, legal actions and bet range (from the engine), winners, rebuy and admin settings |

Each hook calls back with what changed (a roll, a score, a hand won) so the screen can play sounds
and animations. The model plays nothing.

## Why the rules live in the engine folder

Railway builds each engine from its own folder, so an engine cannot read a package beside it. The
app can read outside its folder: `tsconfig.json` maps `@rules/<game>` to the engine's `rules.ts`,
and `metro.config.js` adds every `@rules/*` folder to Metro's `watchFolders`. EAS uploads the whole
repository, so cloud builds see the engine folder too.

## The guards

`src/games/layers.test.ts` (run by `npm test` and in CI):

1. Every game folder has `index.ts`, `model/` and `screens/`, and nothing else at its top.
2. Screens do not import the rules or the server connection. The model does not import drawing,
   UI, media, sound or screens, and has no `.tsx` files.
3. Only `games/<game>/model/` imports `@rules/<game>`.
4. Every game has a `@rules/<game>` path in `tsconfig.json`, and that file's engine imports
   `./rules.js`, so both run the same file. The one exception is a game listed in
   `NO_SHARED_RULES` with its reason: poker, whose engine sends the legal actions and bet range.
5. A rules file imports nothing and uses no `Math.random`, clock or `process`.
6. No file in a game defines a function with the same name as one the rules export, which is how a
   copied rule would look.

`eslint.config.js` has the same import rules as `no-restricted-imports`, so they show in the editor
while you type.
