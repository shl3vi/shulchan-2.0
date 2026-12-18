import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";
import { playerName } from "@/game/name";

/**
 * The name a player sits down with, typed once and kept on this device (in the browser, in this browser).
 * The table forms use it in place of the name field; Settings › Table settings changes it.
 */
const KEY = "loochka.playerName";

type SavedName = {
  /** False until the device has been read, so a form does not show the field and then swap it out. */
  loaded: boolean;
  name: string | null;
};

let saved: SavedName = { loaded: false, name: null };
let reading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function set(next: SavedName) {
  saved = next;
  listeners.forEach((listener) => listener());
}

function read() {
  reading ??= AsyncStorage.getItem(KEY)
    // A name the rules no longer allow is as good as none: the player picks another.
    .then((value) => set({ loaded: true, name: value ? playerName(value) : null }))
    .catch(() => set({ loaded: true, name: null }));
  return reading;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  void read();
  return () => listeners.delete(listener);
}

const current = () => saved;

export function useSavedName(): SavedName {
  return useSyncExternalStore(subscribe, current, current);
}

/** Keeps the name for next time. False, and nothing kept, when the name breaks the rules. */
export async function saveName(raw: string): Promise<boolean> {
  const name = playerName(raw);
  if (!name) return false;
  set({ loaded: true, name });
  try {
    await AsyncStorage.setItem(KEY, name);
  } catch {
    // Kept for this run; the next start asks again.
  }
  return true;
}
