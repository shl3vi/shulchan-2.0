# Splitting an older game

Poker, dice and tiles were written before the split and are listed in `NOT_YET_SPLIT` in
`src/games/layers.test.ts`. Backgammon was split first. Its commit is the worked example.

## Steps

1. **Make the engine's rules pure.** In `<game>-engine/src/rules.ts` (or the file that holds them),
   remove imports and randomness. Pass dice or a shuffled deck in from `index.ts`.
2. **Delete the app's copy.** Dice keeps one in `games/dice/scoring.ts`, tiles in
   `games/tiles/rules.ts`. Add the `@rules/<game>` path to `client/tsconfig.json` and import from it
   in the model instead. Keep anything the engine does not have (display helpers, board diffing)
   in `model/`.
3. **Move files.** Screens, boards, pieces, sounds and the opening form go to `screens/`.
   `view.ts` and `errors.ts` go to `model/`. Fix relative `require`s of images: one more `../`.
4. **Pull the model out of the screen.** Everything that is not drawing moves into
   `model/use<Game>.ts`: reading the session and snapshot, who may act, legal choices, local state
   tied to the game (selection, a pending action), and `emit`. The screen keeps only its own
   state: open menus, animations in progress, video.
5. **Replace `emit` calls in the screen** with `dispatch(intent)`.
6. **Remove the game from `NOT_YET_SPLIT`.** The test fails until you do.
7. Run `npm test`, `npm run typecheck` and `npx expo lint` in `client/`, then
   `npm run typecheck` in the engine.

## Poker

Poker's engine already sends the legal actions and the bet range in the snapshot, so the app needs
no rules of its own and no `@rules/poker` path yet. Splitting it is steps 3 to 6:
`usePokerMoves.ts` becomes the start of `model/usePoker.ts`, and `tableStage.ts` (layout numbers)
belongs in `screens/`.
