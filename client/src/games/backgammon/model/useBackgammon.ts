import { useEffect, useEffectEvent, useRef, useState } from "react";
import { actor as actorOf, legalMoves, newGame, previewMove, type Action, type Color, type Game, type Move } from "@rules/backgammon";
import { useGameSession } from "@/game/GameSession";
import { runningClock } from "@/game/turnTime";
import { seenMove, type SeenMove } from "./board";
import { backgammonView } from "./view";

/** Everything a player can ask for at a backgammon table. The engine checks each one. */
export type BackgammonIntent = Action | { type: "restart" } | { type: "turnTime"; seconds: number };

/**
 * What changed when the model took a new board, so a renderer can play sounds and animations.
 * The model itself plays nothing.
 */
export type BoardChange = {
  /** The first board this screen has seen. Nothing on it is news. */
  first: boolean;
  /** The board came from the server. False for this player's own move, shown at once. */
  remote: boolean;
  /** This board ended the game. */
  won: boolean;
  /** The faces of a new roll, or null when nothing was rolled. */
  rolled: number[] | null;
  /** Checkers moved. */
  moved: boolean;
  /** The one checker that moved, when exactly one did. A renderer can slide it. */
  single: SeenMove | null;
};

function boardKey(game: Game) {
  return JSON.stringify({
    points: game.points,
    bar: game.bar,
    off: game.off,
    shown: game.shown,
    dice: game.dice,
    phase: game.phase,
    turn: game.turn,
    winner: game.winner,
    cube: game.cube,
    cubeOwner: game.cubeOwner,
    score: game.score,
    message: game.message,
    rolls: game.rolls ?? 0,
  });
}

function sameSpots(a: Game, b: Game) {
  return (
    JSON.stringify(a.points) === JSON.stringify(b.points)
    && JSON.stringify(a.bar) === JSON.stringify(b.bar)
    && JSON.stringify(a.off) === JSON.stringify(b.off)
  );
}

/**
 * The backgammon table without any drawing: the server's board, who may act, the legal moves,
 * the player's selection, and one `dispatch` for every intent. A 2D or 3D screen reads this and
 * calls `dispatch`. It never talks to the server or runs the rules itself.
 */
export function useBackgammon(onChange?: (change: BoardChange) => void) {
  const session = useGameSession();
  const { state, emit } = session;
  const view = backgammonView(state);
  const paused = state?.paused === true;

  const youId = state?.you?.id;
  const colors = view?.colors;
  // The opponent is whoever holds the other colour. Someone watching sees white on top.
  const otherId = colors?.white === youId ? colors?.black : colors?.black === youId ? colors?.white : colors?.white;
  const other = state?.players.find((player) => player.id === otherId && player.id !== youId);
  const you = state?.players.find((player) => player.id === youId);
  const myColor: Color | null = youId == null ? null : colors?.white === youId ? "white" : colors?.black === youId ? "black" : null;
  const waiting = other == null;

  const [game, setGame] = useState<Game>(() => newGame());
  const [selected, setSelected] = useState<number | "bar" | null>(null);
  const [rollSent, setRollSent] = useState(false);
  // The last board taken, read in handlers: two boards can arrive before the next render.
  const lastTaken = useRef<Game | null>(null);
  const seenKey = useRef("");

  const actor: Color | null = waiting ? null : actorOf(game);
  const myTurn = !paused && !waiting && myColor != null && actor === myColor;
  const won = game.phase === "over" && game.winner != null;
  const inPlay = game.phase === "roll" || game.phase === "move" || game.phase === "offer";

  function adopt(next: Game, remote: boolean) {
    // Any board from the server, even an unchanged one after a refused roll, answers the pending roll.
    setRollSent(false);
    const key = boardKey(next);
    if (key === seenKey.current) return;
    const prev = lastTaken.current ?? game;
    lastTaken.current = next;
    const first = seenKey.current === "";
    seenKey.current = key;
    setSelected(null);
    setGame(next);
    const rolled = (next.rolls ?? 0) !== (prev.rolls ?? 0) && (next.lastRoll?.length ?? 0) > 0;
    onChange?.({
      first,
      remote,
      won: !first && next.phase === "over" && prev.phase !== "over" && next.winner != null,
      rolled: rolled ? next.lastRoll!.slice() : null,
      moved: !sameSpots(prev, next),
      single: seenMove(prev, next),
    });
  }

  // A new board from the server is adopted with the latest local state (selection, pending roll).
  // That is syncing with the server, so it belongs in an effect.
  const adoptRemote = useEffectEvent((next: Game) => adopt(next, true));
  const serverGame = view?.board;
  useEffect(() => {
    if (!serverGame || typeof serverGame !== "object") return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    adoptRemote(serverGame as Game);
  }, [serverGame]);

  function dispatch(intent: BackgammonIntent) {
    if (paused) return;
    if (intent.type === "move") {
      // The same rules the engine runs land the checker now. The server's board replaces it.
      const chosen: Move = { from: intent.from, to: intent.to, die: intent.die };
      const next = previewMove(game, chosen);
      if (!next) return;
      adopt(next, false);
    }
    if (intent.type === "roll") setRollSent(true);
    emit("move", intent);
  }

  return {
    game,
    myColor,
    actor,
    myTurn,
    won,
    /** The game has started and is not over, so restarting throws it away. */
    inPlay,
    waiting,
    paused,
    /** The moves this player may make now. Empty when it is not their turn. */
    legal: myTurn ? legalMoves(game) : [],
    canRoll: myTurn && !rollSent && (game.phase === "opening" || game.phase === "roll"),
    canAnswer: myTurn && !won && game.phase === "offer",
    selected,
    select: setSelected,
    dispatch,
    wins: view?.log ?? [],
    you: { id: youId, name: you?.name ?? "", isAdmin: state?.you?.isAdmin === true },
    other: other ? { id: other.id, name: other.name, blocked: other.blocked === true } : null,
    /** The time left in this turn, or null when nobody is on the clock. */
    clock: runningClock(state),
    /** Seconds for each turn, or 0 for no clock. The admin sets it. */
    turnSeconds: view?.turnSeconds ?? 0,
    /** The table around the game: pause, idle closing, errors, leaving. */
    table: {
      players: state?.players,
      password: state?.password,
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

export type BackgammonModel = ReturnType<typeof useBackgammon>;
