import { useSyncExternalStore } from "react";
import { Platform } from "react-native";
import { installWay, type InstallWay } from "@/pwa/installWay";

/** What Chrome hands over when the page can be installed. It can be used once. */
type InstallOffer = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
type InstallWindow = Window & { loochkaInstallOffer?: InstallOffer };

const web = Platform.OS === "web" && typeof window !== "undefined";
/** How the page looks when it was opened from its icon. A full screen browser tab is not on the list. */
const APP_WINDOW = "(display-mode: standalone), (display-mode: minimal-ui), (display-mode: window-controls-overlay)";
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((listener) => listener());

let installed = web && openedFromIcon();
/** Installed from this page just now. The page itself is still a browser tab. */
let justInstalled = false;

function openedFromIcon() {
  return window.matchMedia(APP_WINDOW).matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

if (web) {
  window.addEventListener("loochka-install-offer", changed);
  window.addEventListener("appinstalled", () => {
    (window as InstallWindow).loochkaInstallOffer = undefined;
    justInstalled = true;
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

/**
 * True where a person can sign in and open tables: the phone app, and the web app once it is installed.
 * A browser tab is for guests. Null only while the browser build's ready-made HTML is being picked up.
 * This decides what is shown; the server still asks for a sign-in to open a table.
 */
export function useCanHost(): boolean | null {
  return useSyncExternalStore<boolean | null>(subscribe, () => !web || installed, () => null);
}

export function useInstall(): { way: InstallWay; justInstalled: boolean } {
  const way = useSyncExternalStore(subscribe, currentWay, () => "menu" as const);
  const done = useSyncExternalStore(subscribe, () => justInstalled, () => false);
  return { way, justInstalled: done };
}

function currentWay(): InstallWay {
  if (!web) return "menu";
  return installWay({
    agent: navigator.userAgent,
    touchPoints: navigator.maxTouchPoints,
    canPrompt: (window as InstallWindow).loochkaInstallOffer != null,
  });
}

/** Shows the browser's own install question. False when there was none to show. */
export async function askToInstall() {
  const offer = web ? (window as InstallWindow).loochkaInstallOffer : undefined;
  if (!offer) return false;
  await offer.prompt();
  await offer.userChoice;
  // A used offer cannot be shown again. The browser sends a new one if the person said no.
  if ((window as InstallWindow).loochkaInstallOffer === offer) (window as InstallWindow).loochkaInstallOffer = undefined;
  changed();
  return true;
}
