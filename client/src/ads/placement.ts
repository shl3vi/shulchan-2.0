import { Platform } from "react-native";
import { useRemoteConfig } from "@/game/UpdateNotice";
import { useCanHost } from "@/pwa/install";

/**
 * Whether a table may show its ad banner. In the app: never while a hand is being played.
 *
 * In a browser the banner stays for the whole visit to the table. AdSense allows neither hiding a banner for a while
 * nor asking for a new one when the player did not, so it cannot come and go with each hand. The installed web app
 * shows none: AdSense is for web pages, and its rules do not say whether an installed one counts.
 */
export function useTableAdAllowed(handInPlay: boolean) {
  const config = useRemoteConfig();
  const canHost = useCanHost();
  if (Platform.OS === "web") return config.ads.web.mode !== "off" && canHost === false;
  return config.ads.mode !== "off" && !handInPlay;
}
