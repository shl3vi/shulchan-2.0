import type { GameEntry } from "@/games/types";
import { DiceScreen } from "./screens/DiceScreen";
import { OpenDiceTable } from "./screens/OpenDiceTable";

export const dice: GameEntry = {
  Screen: DiceScreen,
  lobby: { icon: "cube", iconSize: 30, title: "diceTable" },
  OpenOptions: OpenDiceTable,
};
