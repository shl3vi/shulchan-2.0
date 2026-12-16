import type { GameEntry } from "@/games/types";
import { OpenPokerTable } from "./screens/OpenPokerTable";
import { PokerScreen } from "./screens/PokerScreen";

export const poker: GameEntry = {
  Screen: PokerScreen,
  lobby: { icon: "diamond", iconSize: 29, title: "pokerTable" },
  OpenOptions: OpenPokerTable,
};
