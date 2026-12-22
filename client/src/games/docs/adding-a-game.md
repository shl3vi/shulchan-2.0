# Adding a game

A new game starts split: `src/games/layers.test.ts` fails until it has `index.ts`, `model/` and
`screens/`, and a `@rules/<game>` path.

## 1. The rules

Write `<game>-engine/src/rules.ts` first. It is the only copy of the rules, used by both the engine
service and the app.

- Plain TypeScript with no imports at all.
- No `Math.random`, `Date` or `process`. Take what varies as an argument: backgammon's `apply`
  takes `rollDie: () => number`, and the engine passes `() => randomInt(1, 7)`.
- Export what the app needs for hints and previews: legal moves, a preview of a move that returns
  `null` when the move is not allowed, who acts next, and any score the screen shows before a
  choice is made.
- Throw a named error (like `IllegalAction`) for a refused action. The engine turns it into a 400.

## 2. The engine service

`<game>-engine/src/index.ts` imports `./rules.js` and serves `/health`, `/games`, `/moves` and `/apply`, like
`backgammon-engine`. Add it to `scripts/dev.mjs`, the CI engine matrix and Railway.

## 3. The server side

`table/src/games/<game>/`, implementing `GameModule`. See the README at the repository root.

Give it a turn clock with `turnClock` from `table/src/turnClock.ts`, so nobody can hold a table up: say which turn is being played and how to play one for someone who ran out of time. The model hands `runningClock(state)` to the screen, which draws it with `table/TurnClock.tsx`.

## 4. The app

```
client/src/games/<game>/
  index.ts          export const <game>: GameEntry = { Screen, lobby, OpenOptions }
  model/
    use<Game>.ts    the hook: state, intents, dispatch, change reports
    view.ts         the game's part of the snapshot
    errors.ts       refusal codes → i18n keys
    board.ts        read-only helpers a renderer needs (optional)
  screens/
    <Game>Screen.tsx
    Open<Game>Table.tsx
```

1. Add `"@rules/<game>": ["../<game>-engine/src/rules.ts"]` to `paths` in `client/tsconfig.json`.
   Metro picks the folder up from there.
2. Write the model hook. It calls `useGameSession()`, reads its part of the snapshot, keeps local
   state (selection, a pending roll), and returns one `dispatch(intent)` that previews with the
   rules where useful and then calls `emit("move", intent)`. Sounds and animations are not its
   job: report each new state through an `onChange` callback and let the screen react.
3. Write the screens. They get everything from the hook and send everything through `dispatch`.
4. Add one line to `client/src/games/registry.ts`.
5. Run `npm test`, `npm run typecheck` and `npx expo lint` in `client/`.
