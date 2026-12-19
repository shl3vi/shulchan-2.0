import * as WebBrowser from "expo-web-browser";
import { Platform } from "react-native";
import { API_URL } from "@/game/api";
import { locale } from "@/i18n";

/** The game's rules page on the website, by the name in its address. */
export type RulesPage = "backgammon" | "poker" | "yatzy" | "scandinavian-yatzy" | "maxi-yatzy" | "rummy-tiles";

/** The rules page for this game, in the app's language: /rules/poker, /he/rules/poker. */
export function rulesUrl(page: RulesPage) {
  const lang = locale();
  return `${API_URL}${lang === "en" ? "" : `/${lang}`}/rules/${page}`;
}

/**
 * Opens the game's rules over the table. On a phone it is the in-app browser, so closing it puts the
 * player back in their seat; in the browser build it is a new tab.
 */
export function openRules(page: RulesPage) {
  const url = rulesUrl(page);
  if (Platform.OS === "web") {
    window.open(url, "_blank", "noopener");
    return;
  }
  void WebBrowser.openBrowserAsync(url, {
    toolbarColor: "#070912",
    controlsColor: "#f3a66f",
    // Android: in the app's own task, so Back returns to the table, not to another app.
    createTask: false,
    showTitle: true,
    presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
    dismissButtonStyle: "done",
  }).catch(() => undefined);
}
