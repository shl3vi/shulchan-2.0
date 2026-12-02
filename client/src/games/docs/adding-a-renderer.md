# Adding a renderer (3D)

A second way to draw a game is a new screen on the same model. The model, the rules and the
engine do not change, so the game plays the same.

1. Put the new screen beside the old one, for example `screens/Backgammon3DScreen.tsx`. The
   guards treat every file under `screens/` the same way.
2. Call the same hook: `const m = useBackgammon(onChange)`.
3. Draw from `m.game`, `m.legal`, `m.selected` and `m.canRoll`, and read the board with the helpers
   in `model/board.ts` (`checkers`, `seenMove`).
4. Send every action through `m.dispatch(...)`, and use `m.select(...)` for the selection.
5. Play sounds and animations from `onChange`: `rolled` holds the faces of a new roll, `single` the
   one checker that moved (slide it), `moved` without `single` means just redraw, and `won` that
   the game just ended.
6. Choose which screen to show in `index.ts`, behind a setting or a flag, and run both side by side
   until the new one matches.

If the new screen needs something the model does not give, add it to the model, worked out from the
rules there. Do not work it out in the screen: the guards stop a screen from importing the rules,
so every renderer gets the same answer from one place.
