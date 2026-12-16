import { useEffect, useRef } from "react";
import { useGameSession } from "@/game/GameSession";
import { mayRebuy } from "./settings";
import { pokerView, type Card, type PokerAction, type RebuyRule } from "./view";

/**
 * Everything a player can ask for at a poker table. The engine checks each one. The admin-only
 * ones (`deal`, `autoDeal`, `turnTime`, `settings`) are not sent for anyone else.
 */
export type PokerIntent =
  | { type: "deal" }
  | { type: "autoDeal"; enabled: boolean }
  | { type: "turnTime"; seconds: number }
  | { type: "settings"; smallBlind?: number; buyIn?: number; rebuy?: RebuyRule }
  | { type: "act"; action: PokerAction; amount?: number }
  | { type: "rebuy"; amount: number };

/** What changed when the model took a new snapshot, so a screen can celebrate. */
export type PokerChange = {
  /** A hand just ended with winners. Not reported for the first snapshot. */
  handEnded: boolean;
};

const ADMIN_ONLY = new Set<PokerIntent["type"]>(["deal", "autoDeal", "turnTime", "settings"]);

/**
 * The poker table without any drawing: the server's view of the hand, whose turn it is and how
 * long they have, this player's cards and choices, and one `dispatch` for every intent. The
 * engine works out the legal actions and bet range, so the app needs no poker rules of its own.
 */
export function usePoker(onChange?: (change: PokerChange) => void) {
  const session = useGameSession();
  const { state, emit } = session;
  const game = pokerView(state);
  const hand = game?.hand ?? null;
  const paused = state?.paused === true;
  const you = state?.you;
  const isAdmin = you?.isAdmin === true;
  const toActId = state?.status.toAct[0] ?? null;
  // Time left as the server saw it, so a wrong phone clock does not matter.
  const turnDeadline = state?.status.turnDeadline;
  const turnLeftMs = turnDeadline != null && state?.serverNow != null ? Math.max(0, turnDeadline - state.serverNow) : undefined;

  // A hand ends when the round goes back to none with winners. Not on the first snapshot.
  const lastRound = useRef<string | null | undefined>(undefined);
  const report = useRef(onChange);
  useEffect(() => {
    report.current = onChange;
  });
  useEffect(() => {
    if (!game) return;
    const before = lastRound.current;
    lastRound.current = game.round;
    if (before == null || game.round != null || game.lastWinners.length === 0) return;
    report.current?.({ handEnded: true });
  }, [game]);

  function dispatch(intent: PokerIntent) {
    if (ADMIN_ONLY.has(intent.type) && !isAdmin) return;
    if (intent.type === "act") {
      emit("move", { type: "act", action: intent.action, ...(intent.amount != null ? { amount: intent.amount } : {}) });
      return;
    }
    emit("move", intent);
  }

  const shown: Card[][] = (game?.shownCards ?? []).reduce<Card[][]>((cards, entry) => {
    cards[entry.seat] = entry.cards;
    return cards;
  }, []);

  return {
    /** The table's snapshot has arrived. Before that there is nothing to draw. */
    ready: state != null && game != null,
    game,
    hand,
    youId: you?.id,
    isAdmin,
    paused,
    toActId,
    turnLeftMs,
    serverNow: state?.serverNow,
    /** A hand is being played. */
    handInPlay: state?.status.phase === "playing",
    pot: game?.pots.reduce((sum, entry) => sum + entry.size, 0) ?? 0,
    /** Seats whose players won the hand that just ended. */
    winnerSeats: new Set(game?.round == null ? (game?.lastWinners ?? []).map((winner) => winner.seat) : []),
    /** Cards shown at the end of a hand, by seat. */
    shown,
    /** The admin may deal the next hand now. */
    canDeal: isAdmin && game?.round == null && !paused,
    /** It is this player's turn: the engine sent their legal actions. */
    yourTurn: (hand?.legalActions.length ?? 0) > 0 && !paused,
    mayRebuy: mayRebuy(game, you?.id),
    /** Players still in the hand. */
    inHandCount: game ? Object.values(game.seats).filter((seat) => seat.inHand).length : 0,
    dispatch,
    /** The table around the game: seats, pause, idle closing, errors, leaving, admin tools. */
    table: {
      players: state?.players ?? [],
      password: state?.password,
      idleCloseAt: state?.idleCloseAt,
      error: session.error,
      errorCode: session.errorCode,
      dismissError: session.dismissError,
      setPaused: session.setPaused,
      leave: session.leave,
      removePlayer: session.removePlayer,
      transferAdmin: session.transferAdmin,
    },
  };
}

export type PokerModel = ReturnType<typeof usePoker>;
