import { z } from "zod";
import type { GameMove, GameModule } from "./games/types.js";
import { publishTable, TABLE_UNCHANGED, withTable, type TableRecord } from "./store.js";

/**
 * A turn clock for games where one player at a time has a turn: each turn has one deadline, and when it passes the
 * server plays the turn for them. So nobody can hold a table up by not playing. Poker has its own, in games/poker.
 *
 * The clock is in the table record, so it survives a restart and every table process agrees on it.
 */
export type TurnClock = {
  /** Which turn this is. A turn keeps its deadline whatever happens in it, so tapping does not buy time. */
  key: string;
  /** Server epoch ms. */
  deadline: number;
};

/** The part of a game's state the clock keeps. */
export type Clocked = {
  /** Seconds for each turn, or 0 for no clock. Absent: the game's default. */
  turnSeconds?: number;
  turn?: TurnClock;
};

export const MIN_TURN_SECONDS = 15;
export const MAX_TURN_SECONDS = 600;

type ClockRules = {
  /** Seconds for each turn until the admin sets something else. */
  seconds: number;
  stateOf(table: TableRecord): Clocked;
  /** Names the turn being played, or null when nobody is holding anybody up. */
  key(table: TableRecord): string | null;
  /** Plays the turn for whoever ran out of time. What it returns runs once the table is saved. */
  playFor(table: TableRecord): Promise<() => Promise<void>>;
};

const turnTimeBody = z.object({
  seconds: z.union([z.literal(0), z.number().int().min(MIN_TURN_SECONDS).max(MAX_TURN_SECONDS)]),
}).strict();

export function turnClock(rules: ClockRules) {
  const seconds = (state: Clocked) => state.turnSeconds ?? rules.seconds;

  /** Gives a new turn its full time, and takes the clock away when no turn is being played. */
  function stamp(table: TableRecord, now: number) {
    const state = rules.stateOf(table);
    const key = seconds(state) > 0 ? rules.key(table) : null;
    if (key == null) delete state.turn;
    else if (state.turn?.key !== key) state.turn = { key, deadline: now + seconds(state) * 1000 };
  }

  function restart(table: TableRecord, now: number) {
    delete rules.stateOf(table).turn;
    stamp(table, now);
  }

  const turnTime: GameMove<z.infer<typeof turnTimeBody>> = {
    schema: turnTimeBody,
    failure: "Cannot change the turn time",
    async run({ table, requireAdmin }, input) {
      requireAdmin();
      const state = rules.stateOf(table);
      if (seconds(state) === input.seconds) return TABLE_UNCHANGED;
      state.turnSeconds = input.seconds;
      // Whoever is playing now gets the new length in full, so the change shows at once.
      restart(table, Date.now());
    },
  };

  const hooks = {
    stamp,
    deadline: (table: TableRecord) => (table.closing || table.paused === true ? null : rules.stateOf(table).turn?.deadline ?? null),
    shift(table: TableRecord, ms: number) {
      const state = rules.stateOf(table);
      if (state.turn) state.turn.deadline += ms;
    },
    /** After a pause the player whose turn it is gets their full time again. */
    resume: restart,
    /** Not counted as activity, so a table everyone has left still closes for being quiet. */
    async onDeadline(tableId: string) {
      const after = await withTable<(() => Promise<void>) | null | typeof TABLE_UNCHANGED>(tableId, async (table) => {
        const { turn } = rules.stateOf(table);
        if (!turn || table.closing || table.paused === true) return TABLE_UNCHANGED;
        if (rules.key(table) !== turn.key) {
          // The table moved on without the clock, as when the debug page plays.
          stamp(table, Date.now());
          return null;
        }
        if (Date.now() < turn.deadline) return TABLE_UNCHANGED;
        const note = await rules.playFor(table);
        stamp(table, Date.now());
        return note;
      });
      if (after === TABLE_UNCHANGED) return;
      await publishTable(tableId);
      await after?.();
    },
  } satisfies Partial<GameModule>;

  return {
    hooks,
    turnTime,
    /** For a game's view: the shared status's deadline, and the setting for the admin's menu. */
    status(table: TableRecord): { turnDeadline?: number } {
      const { turn } = rules.stateOf(table);
      return turn && hooks.deadline(table) != null && rules.key(table) === turn.key ? { turnDeadline: turn.deadline } : {};
    },
    seconds: (table: TableRecord) => seconds(rules.stateOf(table)),
  };
}
