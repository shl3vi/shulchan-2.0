import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";
import { RULES, type Rules } from "@rules/dice";

/**
 * The Yatzy rules a host last opened a table with, kept on this device, so the create page starts
 * on them. North American until a host picks another.
 */
const KEY = "loochka.yatzyRules";

type Choice = { loaded: boolean; rules: Rules };

let choice: Choice = { loaded: false, rules: "na" };
let reading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function set(next: Choice) {
  choice = next;
  listeners.forEach((listener) => listener());
}

function read() {
  reading ??= AsyncStorage.getItem(KEY)
    .then((value) => set({ loaded: true, rules: (RULES as readonly string[]).includes(value ?? "") ? (value as Rules) : "na" }))
    .catch(() => set({ loaded: true, rules: "na" }));
  return reading;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  void read();
  return () => listeners.delete(listener);
}

const current = () => choice;

export function useRulesChoice(): Choice {
  return useSyncExternalStore(subscribe, current, current);
}

export function chooseRules(rules: Rules) {
  set({ loaded: true, rules });
  AsyncStorage.setItem(KEY, rules).catch(() => undefined);
}
