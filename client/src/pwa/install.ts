import { useSyncExternalStore } from "react";
import { Platform } from "react-native";
import { router } from "expo-router";
import { remoteConfig, remoteConfigAsked, subscribeRemoteConfig } from "@/game/remoteConfig";
import { installWay, isIphoneBrowser, leaveAppUrl, type InstallWay } from "@/pwa/installWay";

/** What Chrome hands over when the page can be installed. It can be used once. */
type InstallOffer = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
type InstallWindow = Window & { loochkaInstallOffer?: InstallOffer };

const web = Platform.OS === "web" && typeof window !== "undefined";
/** How the page looks when it was opened from its icon. A full screen browser tab is not on the list. */
const APP_WINDOW = "(display-mode: standalone), (display-mode: minimal-ui), (display-mode: window-controls-overlay)";
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((listener) => listener());

let installed = web && openedFromIcon();
/**
 * How far an install started from this page has come: `adding` once the person said yes to the browser's question,
 * `done` when the browser reports it finished. The page itself is still a browser tab. An iPhone reports neither.
 */
export type InstallProgress = "none" | "adding" | "done";
let progress: InstallProgress = "none";

function openedFromIcon() {
  return window.matchMedia(APP_WINDOW).matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

if (web) {
  window.addEventListener("loochka-install-offer", changed);
  window.addEventListener("appinstalled", () => {
    (window as InstallWindow).loochkaInstallOffer = undefined;
    progress = "done";
    changed();
  });
  // On a computer, installing turns the open tab into the app's window.
  window.matchMedia(APP_WINDOW).addEventListener("change", () => {
    if (installed || !openedFromIcon()) return;
    installed = true;
    changed();
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** True in a browser tab, false in the phone app and the installed web app. Null as in useCanHost. */
export function useInTab(): boolean | null {
  return useSyncExternalStore<boolean | null>(subscribe, () => web && !installed, () => null);
}

const iphoneTab = web && isIphoneBrowser(navigator.userAgent);

/**
 * True where a person can sign in and open tables: the phone app, the web app once it is installed, and a browser on
 * an iPhone while the `iphoneWebHost` switch on the admin site is on. Any other browser tab is for guests.
 * Null while the browser build's ready-made HTML is being picked up, and on an iPhone until the switch is known.
 * This decides what is shown; the server still asks for a sign-in to open a table.
 */
export function useCanHost(): boolean | null {
  return useSyncExternalStore<boolean | null>(subscribeCanHost, canHost, () => null);
}

function canHost() {
  if (!web || installed) return true;
  if (!iphoneTab) return false;
  return remoteConfigAsked() ? remoteConfig().flags.iphoneWebHost : null;
}

function subscribeCanHost(listener: () => void) {
  const stop = [subscribe(listener), subscribeRemoteConfig(listener)];
  return () => stop.forEach((end) => end());
}

export function useInstall(): { way: InstallWay; progress: InstallProgress } {
  const way = useSyncExternalStore(subscribe, currentWay, () => "menu" as const);
  const current = useSyncExternalStore(subscribe, () => progress, () => "none" as const);
  return { way, progress: current };
}

function currentWay(): InstallWay {
  if (!web) return "menu";
  return installWay({
    agent: navigator.userAgent,
    touchPoints: navigator.maxTouchPoints,
    canPrompt: (window as InstallWindow).loochkaInstallOffer != null,
  });
}

/**
 * Inside Instagram, Threads or Facebook: asks that app to open "Create a new table" in the phone's own browser, where
 * LOOCHKA can be installed. False anywhere else. Call it straight from a tap: an iPhone ignores it otherwise.
 */
export function leaveInAppBrowser() {
  if (!web || installed) return false;
  const url = leaveAppUrl({ agent: navigator.userAgent, touchPoints: navigator.maxTouchPoints }, `${location.origin}/play/create-table`);
  if (!url) return false;
  location.href = url;
  return true;
}

let opening = false;

/**
 * Opens "Create a new table". Inside Instagram, Threads or Facebook it goes to the phone's own browser, and the page
 * left behind shows how to get there by hand, because the app can refuse without saying so.
 */
export function openCreateTable() {
  if (opening) return;
  if (!leaveInAppBrowser()) {
    router.push("/create-table");
    return;
  }
  opening = true;
  // Changing the page's address at once could cancel the way out.
  setTimeout(() => {
    opening = false;
    router.push("/create-table");
  }, 300);
}

/** Shows the browser's own install question. False when there was none to show. */
export async function askToInstall() {
  const offer = web ? (window as InstallWindow).loochkaInstallOffer : undefined;
  if (!offer) return false;
  await offer.prompt();
  const { outcome } = await offer.userChoice;
  // The browser can report "done" before this answer arrives.
  if (outcome === "accepted" && progress === "none") progress = "adding";
  // A used offer cannot be shown again. The browser sends a new one if the person said no.
  if ((window as InstallWindow).loochkaInstallOffer === offer) (window as InstallWindow).loochkaInstallOffer = undefined;
  changed();
  return true;
}
