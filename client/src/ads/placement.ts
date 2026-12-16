import { Platform } from "react-native";
import { useRemoteConfig } from "@/game/UpdateNotice";

/** Whether a table may show its ad banner: never while a hand is being played. */
export function useTableAdAllowed(handInPlay: boolean) {
  const config = useRemoteConfig();
  // AdMob has no web banner, so the browser keeps no empty ad slot. The get-the-app strip sits there instead.
  return Platform.OS !== "web" && config.ads.mode !== "off" && !handInPlay;
}
