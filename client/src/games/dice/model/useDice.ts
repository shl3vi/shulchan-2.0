import { useEffect, useEffectEvent, useRef, useState } from "react";
import { diceCount, onSavedRoll, ROLLS_PER_TURN, scoreFor, type Category, type Game, type Player } from "@rules/dice";
import { useGameSession } from "@/game/GameSession";
import { runningClock } from "@/game/turnTime";
import { totalOf } from "./card";
import { diceRulesOf, diceView } from "./view";

/** Everything a player can ask for at a dice table. The engine checks each one. */
export type DiceIntent =
  | { type: "start" }
  | { type: "roll" }
  | { type: "hold"; index: number }
  | { type: "score"; category: Category }
  | { type: "turnTime"; seconds: number };

/** What changed when the model took a new game from the server, so a screen can call it out. */
export type DiceChange = {
  /** This game just ended. */
  ended: boolean;
  /** Someone just scored a box. Not reported for the first game this screen sees. */
  scored: { playerId: string; name: string; mine: boolean; category: Category; points: number } | null;
};


/**
 * The dice table without any drawing: the server's game, whose turn it is, the kept dice, the
 * chosen box and what it scores, and one `dispatch` for every intent. A screen reads this and calls
 * `dispatch`. It never talks to the server or runs the rules itself.
 */
export function useDice(onChange?: (change: DiceChange) => void) {
  const session = useGameSession();
  const { state, emit } = session;
  const view = diceView(state);
  const paused = state?.paused === true;
  const youId = state?.you?.id;
  const game: Game | null = view?.play ?? null;
  const rules = diceRulesOf(view);
  const noHold = Array.from({ length: diceCount(rules) }, () => false);

  const [held, setHeld] = useState<boolean[]>(noHold);
  const [rollSent, setRollSent] = useState(false);
  const [selected, setSelected] = useState<Category | null>(null);
  const seenLast = useRef("");
  const seenPhase = useRef<string | null>(null);

  const current = game && game.phase === "playing" ? game.players[game.turn] : undefined;
  const myTurn = !paused && current != null && current.id === youId;
  const inGame = game != null && game.players.some((player) => player.id === youId && !player.left);
  const rolled = game != null && game.rollsLeft < ROLLS_PER_TURN;
  const over = game?.phase === "over";
  /** Changes when the turn passes or anyone scores, so a pinned card can let go. */
  const turnKey = game ? `${game.turn}:${game.players.map((player) => Object.keys(player.scores).length).join(",")}` : "";

  // What the server says, adopted as it arrives: the kept dice, the end of a pending roll, a score to call out.
  const adopt = useEffectEvent((next: Game | null) => {
    setRollSent(false);
    setHeld(next?.held ?? noHold);
    if (!next) return;
    const ended = seenPhase.current === "playing" && next.phase === "over";
    seenPhase.current = next.phase;
    let scored: DiceChange["scored"] = null;
    const lastKey = next.last ? `${next.last.playerId}:${next.last.category}:${next.rolls}` : "";
    if (lastKey && lastKey !== seenLast.current) {
      const first = seenLast.current === "";
      seenLast.current = lastKey;
      if (!first && next.last) {
        setSelected(null);
        const who = next.players.find((player) => player.id === next.last!.playerId);
        scored = { ...next.last, name: who?.name ?? "", mine: next.last.playerId === youId };
      }
    } else if (!lastKey) {
      seenLast.current = "none";
    }
    if (ended || scored) onChange?.({ ended, scored });
  });
  // Syncing with the server's game, as the backgammon model does with its board.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    adopt(game);
  }, [game]);

  /** Maxi Yatzy: this turn's three rolls are spent and the player has saved ones to go on with. */
  const savedRoll = myTurn && onSavedRoll(game!, current);
  const canScoreNow = myTurn && rolled && !rollSent;
  const canHold = myTurn && rolled && (game!.rollsLeft > 0 || savedRoll) && !rollSent;
  const canRoll = myTurn && (game!.rollsLeft > 0 || savedRoll) && !rollSent && !(rolled && held.every(Boolean));

  function send(type: string, body: object = {}) {
    if (paused) return;
    emit("move", { type, ...body });
  }

  function dispatch(intent: DiceIntent) {
    if (intent.type === "start") {
      send("start");
    } else if (intent.type === "roll") {
      if (!canRoll) return;
      setRollSent(true);
      setSelected(null);
      send("roll");
    } else if (intent.type === "hold") {
      if (!canHold) return;
      const next = held.map((value, at) => (at === intent.index ? !value : value));
      setHeld(next);
      send("hold", { held: next });
    } else if (intent.type === "score") {
      if (!canScoreNow) return;
      send("score", { category: intent.category });
      setSelected(null);
    } else if (intent.type === "turnTime") {
      send("turnTime", { seconds: intent.seconds });
    }
  }

  const lineup: Player[] = game
    ? game.players
    : [...(state?.players ?? [])].sort((a, b) => a.seat - b.seat).slice(0, 6).map((player) => ({ id: player.id, name: player.name, scores: {}, fiveKindBonus: 0 }));

  return {
    /** The table's snapshot has arrived. Before that there is nothing to draw. */
    ready: state != null && view != null,
    /** The table's rules: North American, Scandinavian or Maxi Yatzy. */
    rules,
    game,
    log: view?.log ?? [],
    youId,
    current,
    myTurn,
    inGame,
    rolled,
    over,
    turnKey,
    held,
    rollSent,
    /** The box this player has picked, before they confirm it. */
    selected,
    select: setSelected,
    /** What the picked box scores with these dice. */
    selectedPoints: selected && game && current ? scoreFor(selected, game.dice, current, rules) : 0,
    canRoll,
    canHold,
    /** Rolls this player saved in earlier turns (Maxi Yatzy), and whether the next roll spends one. */
    saved: current?.saved ?? 0,
    savedRoll,
    /** This player may score a box now. A screen adds whether that card is on show. */
    canScoreNow,
    /** The players in the game, or the seated players before one starts. */
    lineup,
    /** Seated players who are not in the game. */
    watchers: (state?.players ?? []).filter((player) => !lineup.some((entry) => entry.id === player.id)),
    /** Everyone in the game, highest total first, once it is over. */
    ranking: over ? [...game!.players].sort((a, b) => totalOf(b, rules) - totalOf(a, rules)) : [],
    dispatch,
    /** The time left in this turn, or null when nobody is on the clock. */
    clock: runningClock(state),
    /** Seconds for each turn, or 0 for no clock. The admin sets it. */
    turnSeconds: view?.turnSeconds ?? 0,
    /** The table around the game: seats, pause, idle closing, errors, leaving. */
    table: {
      players: state?.players ?? [],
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

export type DiceModel = ReturnType<typeof useDice>;
