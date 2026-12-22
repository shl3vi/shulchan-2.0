import { useEffect, useEffectEvent, useRef, useState } from "react";
import { checkDraft } from "@rules/tiles";
import { useGameSession } from "@/game/GameSession";
import { runningClock } from "@/game/turnTime";
import { arrangeDraft } from "./rack";
import { tilesView, type TilesPlayerView, type TilesPlayView } from "./view";

/** Everything a player can do at a tiles table. Only `start`, `play` and `draw` reach the engine. */
export type TilesIntent =
  | { type: "start" }
  /** The admin sets how long each turn may take. 0 is no clock. */
  | { type: "turnTime"; seconds: number }
  /** Pick up a tile, or put it down again. */
  | { type: "select"; tile: string }
  /** Put every picked-up tile down. */
  | { type: "clear" }
  /** Put the picked-up tiles into a set on the table, or into a new set. */
  | { type: "place"; into: number | "new" }
  /** Take the picked-up tiles back to the rack. Tiles that were on the table before stay there. */
  | { type: "return" }
  /** Throw away this turn's arrangement. */
  | { type: "undo" }
  /** Send the arranged table to the engine. */
  | { type: "play" }
  /** Draw a tile, or pass when the pool is empty. */
  | { type: "draw" };

/** What changed when the model took a new game from the server, so a screen can call it out. */
export type TilesChange = {
  /** This game just ended. */
  ended: boolean;
  /** What the last player did, when a turn passed. */
  last: { kind: "play" | "draw" | "pass"; name: string; mine: boolean; tiles: number } | null;
  /** The tile this player just drew. */
  drew: string | null;
};

type Draft = { sets: string[][]; rack: string[] };

/**
 * The tiles table without any drawing: the server's game, this player's rack, the arrangement in
 * progress and whether it is a legal play, and one `dispatch` for every intent. A screen reads this
 * and calls `dispatch`. It never talks to the server or runs the rules itself.
 */
export function useTiles(onChange?: (change: TilesChange) => void) {
  const session = useGameSession();
  const { state, emit } = session;
  const view = tilesView(state);
  const paused = state?.paused === true;
  const youId = state?.you?.id;
  const play: TilesPlayView | null = view?.play ?? null;
  const me = play?.players.find((player) => player.id === youId);
  const current = play && play.phase === "playing" ? play.players[play.turn] : undefined;
  const myTurn = !paused && current != null && current.id === youId;
  const over = play?.phase === "over";

  const [draft, setDraft] = useState<Draft | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [sent, setSent] = useState(false);
  const seen = useRef<{ turns: number; rack: string[]; phase: string } | null>(null);

  // A new table from the server ends any arrangement in progress and reports what happened.
  const adopt = useEffectEvent((next: TilesPlayView | null) => {
    setSent(false);
    if (!next) {
      seen.current = null;
      setDraft(null);
      setSelected([]);
      return;
    }
    const mine = next.players.find((player) => player.id === youId);
    const previous = seen.current;
    seen.current = { turns: next.turns, rack: mine?.rack ?? [], phase: next.phase };
    if (!previous || previous.turns !== next.turns || previous.phase !== next.phase) {
      setDraft(null);
      setSelected([]);
    }
    if (!previous) return;
    const ended = previous.phase === "playing" && next.phase === "over";
    let last: TilesChange["last"] = null;
    let drew: string | null = null;
    if (previous.turns !== next.turns && next.last) {
      const who = next.players.find((player) => player.id === next.last!.playerId);
      last = { kind: next.last.kind, name: who?.name ?? "", mine: who?.id === youId, tiles: next.last.tiles };
      if (last.kind === "draw" && last.mine) drew = (mine?.rack ?? []).find((tile) => !previous.rack.includes(tile)) ?? null;
    }
    if (ended || last) onChange?.({ ended, last, drew });
  });
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    adopt(play);
  }, [play]);

  const baseTable = play?.table ?? [];
  const baseRack = me?.rack ?? [];
  const sets = draft?.sets ?? baseTable;
  const rack = draft?.rack ?? baseRack;
  const onTableBefore = new Set(baseTable.flat());
  const check = checkDraft(baseTable, sets, me?.melded === true);
  const changed = draft != null && check.placed > 0;
  const selecting = selected.length > 0;
  const canArrange = myTurn && !sent;

  function send(type: string, body: object = {}) {
    if (paused) return;
    emit("move", { type, ...body });
  }

  /** Lifts the selected tiles out of wherever they are and hands back the rest. */
  function lift(from: Draft) {
    return {
      sets: from.sets.map((set) => set.filter((tile) => !selected.includes(tile))),
      rack: from.rack.filter((tile) => !selected.includes(tile)),
    };
  }

  /**
   * Carries out an intent. Returns whether anything happened, so a screen knows when to play a
   * sound, and `tableStays` when some tiles stayed on the table because they were there before.
   */
  function dispatch(intent: TilesIntent): { done: boolean; tableStays?: boolean } {
    switch (intent.type) {
      case "start":
        send("start");
        return { done: true };
      case "select":
        if (!canArrange) return { done: false };
        setSelected((value) => (value.includes(intent.tile) ? value.filter((entry) => entry !== intent.tile) : [...value, intent.tile]));
        return { done: true };
      case "turnTime":
        send("turnTime", { seconds: intent.seconds });
        return { done: true };
      case "clear":
        setSelected([]);
        return { done: true };
      case "place": {
        if (!myTurn || !selecting) return { done: false };
        const lifted = lift(draft ?? { sets: baseTable, rack: baseRack });
        const index = intent.into;
        const target = index === "new" ? selected.slice() : [...lifted.sets[index]!, ...selected];
        const nextSets = index === "new"
          ? [...lifted.sets, arrangeDraft(target)]
          : lifted.sets.map((set, at) => (at === index ? arrangeDraft(target) : set));
        setDraft({ sets: nextSets.filter((set) => set.length > 0), rack: lifted.rack });
        setSelected([]);
        return { done: true };
      }
      case "return": {
        if (!myTurn || !selecting) return { done: false };
        const stuck = selected.filter((tile) => onTableBefore.has(tile));
        const mine = selected.filter((tile) => !onTableBefore.has(tile));
        const base: Draft = draft ?? { sets: baseTable, rack: baseRack };
        if (mine.length > 0) {
          setDraft({
            sets: base.sets.map((set) => set.filter((tile) => !mine.includes(tile))).filter((set) => set.length > 0),
            rack: [...base.rack.filter((tile) => !mine.includes(tile)), ...mine.filter((tile) => !base.rack.includes(tile))],
          });
        }
        setSelected(stuck);
        return { done: true, tableStays: stuck.length > 0 };
      }
      case "undo":
        setDraft(null);
        setSelected([]);
        return { done: true };
      case "play":
        if (!changed || !check.ok) return { done: false };
        setSent(true);
        setSelected([]);
        send("play", { table: sets });
        return { done: true };
      case "draw":
        if (!canArrange) return { done: false };
        setSent(true);
        setDraft(null);
        setSelected([]);
        send("draw");
        return { done: true };
    }
  }

  const players = state?.players ?? [];
  const lineup: TilesPlayerView[] = play
    ? play.players
    : [...players].sort((a, b) => a.seat - b.seat).slice(0, 4).map((player) => ({ id: player.id, name: player.name, melded: false, left: false, count: 0 }));

  return {
    /** The table's snapshot has arrived. Before that there is nothing to draw. */
    ready: state != null && view != null,
    play,
    log: view?.log ?? [],
    youId,
    me,
    current,
    myTurn,
    over,
    /** The sets as they stand: this turn's arrangement, or the table as the server has it. */
    sets,
    /** This player's rack as it stands, in no particular order. */
    rack,
    /** Tiles that were on the table before this turn. They cannot go back to a rack. */
    onTableBefore,
    /** An arrangement is in progress. */
    drafting: draft != null,
    /** Whether the arrangement is a legal play, and why not. */
    check,
    /** The arrangement places at least one tile. */
    changed,
    selected,
    selecting,
    sent,
    /** This player is seated at the table. */
    seated: players.some((player) => player.id === youId),
    lineup,
    ranking: over && play ? [...play.players].sort((a, b) => (play.points[b.id] ?? 0) - (play.points[a.id] ?? 0)) : [],
    dispatch,
    /** The time left in this turn, or null when nobody is on the clock. */
    clock: runningClock(state),
    /** Seconds for each turn, or 0 for no clock. The admin sets it. */
    turnSeconds: view?.turnSeconds ?? 0,
    /** The table around the game: seats, pause, idle closing, errors, leaving. */
    table: {
      players,
      password: state?.password,
      paused,
      isAdmin: state?.you?.isAdmin === true,
      idleCloseAt: state?.idleCloseAt,
      serverNow: state?.serverNow,
      error: session.error,
      errorCode: session.errorCode,
      dismissError: session.dismissError,
      setPaused: session.setPaused,
      leave: session.leave,
      removePlayer: session.removePlayer,
    },
  };
}

export type TilesModel = ReturnType<typeof useTiles>;
