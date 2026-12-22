import { useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, Easing, Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { StatusBar } from "expo-status-bar";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTableAdAllowed } from "@/ads/placement";
import { SeatSafety } from "@/game/SeatSafety";
import { TableHold } from "@/game/TableHold";
import { playSfx } from "@/game/sfx";
import type { RunningClock } from "@/game/turnTime";
import type { Credentials, PublicPlayer } from "@/game/types";
import { diceCount, isAllSame, ROLLS_PER_TURN, totalOf, upperBonus, type Category, type DicePlayer, type DiceRules } from "@/games/dice/model/card";
import { DICE_ERRORS } from "@/games/dice/model/errors";
import { useDice, type DiceChange } from "@/games/dice/model/useDice";
import { DieFace, TAG_BELOW, TrayDie } from "@/games/dice/screens/Die";
import { boxLabel } from "@/games/dice/screens/labels";
import { Scorecard } from "@/games/dice/screens/Scorecard";
import { t, type MessageKey } from "@/i18n";
import { SeatVideo } from "@/media/SeatVideo";
import { useTableVideo } from "@/media/useTableVideo";
import { CameraButton, RoomLight, TableMenu, TalkButton, turnTimeItem } from "@/table/TableControls";
import { CopyField, ErrorBanner, HomeButton, shareTable, TableFooter, tableError, VideoNotice } from "@/table/TableParts";
import { SeatStrip, uprightStripSize, type StripSeat } from "@/table/SeatStrip";
import { tableStyles } from "@/table/tableStyles";
import { useBlockedVideo } from "@/table/useBlockedVideo";
import { ConfirmDialog } from "@/ui/ConfirmDialog";
import { openRules, type RulesPage } from "@/table/openRules";

type VideoTrackLike = Parameters<typeof SeatVideo>[0]["track"];

/** Each rule set's page on the website, opened from the table menu. */
const RULES_PAGE: Record<DiceRules, RulesPage> = { na: "yatzy", sc: "scandinavian-yatzy", maxi: "maxi-yatzy" };

/** What the lobby says about each rule set. */
const LOBBY: Record<DiceRules, { title: MessageKey; pill: MessageKey | null; text: MessageKey; facts: [MessageKey, MessageKey, MessageKey] }> = {
  na: { title: "diceTable", pill: null, text: "dcLobbyText", facts: ["dcFact1", "dcFact2", "dcFact3"] },
  sc: { title: "diceTable", pill: "dcRulesSc", text: "dcLobbyText", facts: ["dcFact1", "dcFact2Sc", "dcFact3Sc"] },
  maxi: { title: "dcMaxiTitle", pill: "dcSixDice", text: "dcLobbyTextMaxi", facts: ["dcFact1Maxi", "dcFact2Maxi", "dcFact3Maxi"] },
};

/** The video tiles along the top, one per player in the game, or per seated player before it starts. */
function diceSeats({
  lineup,
  seated,
  youId,
  tracks,
  closing,
  started,
  currentId,
  clock,
  viewedId,
  winners,
  rules,
  onPick,
  onSeat,
}: {
  lineup: DicePlayer[];
  seated: PublicPlayer[];
  youId?: string;
  tracks: Map<string, VideoTrackLike>;
  closing: ReadonlySet<string>;
  started: boolean;
  currentId?: string;
  clock: RunningClock | null;
  viewedId?: string;
  winners: string[];
  rules: DiceRules;
  onPick: (id: string) => void;
  onSeat: (player: PublicPlayer) => void;
}): StripSeat[] {
  return lineup.map((player) => {
    const seat = seated.find((entry) => entry.id === player.id);
    const track = tracks.get(player.id);
    const openSeat = seat && seat.id !== youId ? () => onSeat(seat) : undefined;
    return {
      id: player.id,
      label: player.id === youId ? t("dcYou") : player.name,
      initialOf: player.name,
      video: track ? <SeatVideo track={track} closing={closing.has(player.id)} /> : undefined,
      badge: started ? String(totalOf(player, rules)) : undefined,
      active: currentId === player.id,
      clock: currentId === player.id ? clock : null,
      chosen: viewedId === player.id,
      winner: winners.includes(player.id),
      gone: player.left === true || (started && !seat),
      // While a game is on, a tap shows that player's card, and holding opens the seat's menu.
      onPress: started ? () => onPick(player.id) : openSeat,
      onLongPress: openSeat,
    };
  });
}

/** "Five dice!" bursting over the tray. */
function Burst({ text, burstKey }: { text: string; burstKey: number }) {
  const [pop] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (burstKey === 0) return;
    pop.setValue(0);
    Animated.sequence([
      Animated.spring(pop, { toValue: 1, useNativeDriver: true, friction: 4, tension: 120 }),
      Animated.delay(900),
      Animated.timing(pop, { toValue: 2, duration: 320, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]).start();
  }, [burstKey, pop]);
  if (burstKey === 0) return null;
  const scale = pop.interpolate({ inputRange: [0, 1, 2], outputRange: [0.3, 1, 1.25] });
  const opacity = pop.interpolate({ inputRange: [0, 0.2, 1, 2], outputRange: [0, 1, 1, 0] });
  return (
    <Animated.View pointerEvents="none" style={[styles.burst, { opacity, transform: [{ scale }, { rotate: "-6deg" }] }]}>
      <Text style={styles.burstText}>{text}</Text>
    </Animated.View>
  );
}

/** The turn's rolls as three dots, and in Maxi Yatzy the player's saved rolls as a dark chip beside them. */
function RollPips({ left, saved }: { left: number; saved: number }) {
  return (
    <View style={styles.pips}>
      {Array.from({ length: ROLLS_PER_TURN }, (_, index) => (
        <View key={index} style={[styles.rollPip, index < left ? styles.rollPipOn : null]} />
      ))}
      {saved > 0 ? (
        <View style={styles.savedChip} accessibilityLabel={t("dcSavedRolls", { n: saved })}>
          <Text style={styles.savedText} numberOfLines={1}>{t("dcSavedShort", { n: saved })}</Text>
        </View>
      ) : null}
    </View>
  );
}

// The table's vertical sizes, shared by the styles and by the sum that fits the table to the screen.
const TOP_ROOM = 54; // under the home and menu buttons
const UP_ROOM = 8; // the players' tiles moved up between the home and menu buttons
const BUTTON_ROOM = 12 + 42 + 8; // a home or menu button, its edge and a gap, on each side of the tiles moved up
const GAP = 10;
const CONTENT_BOTTOM = 8;
const WATCHERS_LINE = 15;
const STRIP_MAX = 106;
const TILE_TALLEST = 150;
const TILE_SHORTEST = 64;
const DIE_MAX = 56;
const DIE_MIN = 40;
const TRAY_TOP = 12; // room for a kept die to lift
const TRAY_BOTTOM = 6;
const TRAY_BORDER = 3;
const TRAY_CHROME = TRAY_TOP + TRAY_BOTTOM + 2 * TRAY_BORDER + TAG_BELOW;
const FIT_SPARE = 6;

/**
 * The flat (2D) dice table. It draws what `useDice` holds and sends intents back through
 * `dispatch`. Game logic lives in the model, never here: a 3D table would replace this file and
 * keep the model as it is.
 */
export function DiceScreen({ credentials }: { credentials: Credentials }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const showAd = useTableAdAllowed(false);
  const [pinned, setPinned] = useState<{ id: string; turn: string } | null>(null);
  const [showing, setShowing] = useState<{ playerId: string; category: Category } | null>(null);
  const [burst, setBurst] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [menuSheet, setMenuSheet] = useState<"info" | "log" | null>(null);
  const [seatSheet, setSeatSheet] = useState<PublicPlayer | null>(null);
  const [confirmRestart, setConfirmRestart] = useState(false);
  // The scroll area's height and the scorecard's, measured, so the players and the tray can shrink to fit above the card.
  const [fit, setFit] = useState({ viewport: 0, card: 0 });
  const showTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The rules, for the call-out that runs from the model's change report.
  const rulesRef = useRef<DiceRules>("na");
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Applause, the chip sound and the call-out follow what the model reports. The model plays nothing itself.
  function onChange(change: DiceChange) {
    if (change.ended) playSfx("applause");
    const last = change.scored;
    if (!last) return;
    setShowing({ playerId: last.playerId, category: last.category });
    setToast(`${last.mine ? t("dcYou") : last.name} +${last.points} · ${t(boxLabel(last.category, rulesRef.current))}`);
    playSfx("chip");
    if (showTimer.current) clearTimeout(showTimer.current);
    showTimer.current = setTimeout(() => setShowing(null), 1700);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2200);
  }

  const m = useDice(onChange);
  const { game, rules, youId, current, myTurn, inGame, rolled, over, turnKey, held, selected, lineup, watchers, ranking, canHold, canRoll, selectedPoints } = m;
  useEffect(() => {
    rulesRef.current = rules;
  }, [rules]);
  const dice = diceCount(rules);
  const setSelected = m.select;
  const { paused, isAdmin, error, errorCode } = m.table;
  const onPause = m.table.setPaused;
  const onDismissError = m.table.dismissError;
  const video = useTableVideo(credentials, paused, "dice");
  useBlockedVideo(video.holdOff, m.table.players);

  useEffect(() => () => {
    if (showTimer.current) clearTimeout(showTimer.current);
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  if (!m.ready) return <View style={styles.screen} />;

  const winnerId = over ? game!.winners[0] : undefined;
  const defaultView = showing?.playerId ?? (over ? winnerId : current?.id) ?? youId;
  const viewingId = pinned && pinned.turn === turnKey ? pinned.id : defaultView;
  const viewed = game?.players.find((player) => player.id === viewingId) ?? game?.players.find((player) => player.id === youId) ?? game?.players[0];
  const viewedIsCurrent = viewed != null && current != null && viewed.id === current.id && !showing;
  const preview = viewedIsCurrent && rolled && !m.rollSent;
  const canScore = m.canScoreNow && viewedIsCurrent;

  const seats = diceSeats({
    lineup,
    seated: m.table.players,
    youId,
    tracks: video.tracks,
    closing: video.closing,
    started: game != null,
    currentId: current?.id,
    clock: m.clock,
    viewedId: game ? viewed?.id : undefined,
    winners: over ? game!.winners : [],
    rules,
    onPick: (id) => setPinned({ id, turn: turnKey }),
    onSeat: setSeatSheet,
  });

  // During a game the whole table should fit without scrolling, the card's total included. Nothing sits between
  // the dice and the card: the turn hint is in the bar with the action, and the card's title on its Total row.
  // What the card leaves over goes to the players' tiles, which stand upright, and to the dice, which give way
  // only once the tiles are down to their shortest. With room beside the home and menu buttons (one row of
  // tiles, wide enough there), the tiles move up between them, whichever way gives the bigger tiles.
  const stripWidth = Math.min(width, 520) - 32;
  // Five dice keep at least 12 between them; six, 8, so they still fit a narrow phone at 43 or more.
  const naturalDie = Math.min(DIE_MAX, Math.floor((stripWidth - 28 - (dice - 1) * (dice > 5 ? 8 : 12)) / dice));
  type Placement = { top: number; die: number; strip: ReturnType<typeof uprightStripSize> };
  const place = (up: boolean): Placement => {
    const top = insets.top + (up ? UP_ROOM : TOP_ROOM);
    const span = up ? Math.min(stripWidth, width - 2 * BUTTON_ROOM) : stripWidth;
    const rows = seats.length > 4 ? 2 : 1;
    const shortest = rows * TILE_SHORTEST + (rows - 1) * 8;
    let die = naturalDie;
    let room = rows * TILE_TALLEST;
    if (fit.viewport > 0 && fit.card > 0) {
      const watchersLine = watchers.length > 0 ? WATCHERS_LINE + GAP : 0;
      const free = fit.viewport - top - CONTENT_BOTTOM - fit.card - 2 * GAP - watchersLine - FIT_SPARE;
      room = free - (die + TRAY_CHROME);
      if (room < shortest) {
        die = Math.max(Math.min(DIE_MIN, die), die - (shortest - room));
        room = free - (die + TRAY_CHROME);
      }
    }
    return { top, die, strip: uprightStripSize(seats.length, span, Math.max(room, shortest), TILE_TALLEST) };
  };
  const under = place(false);
  const beside = seats.length <= 4 ? place(true) : null;
  const placement = beside && beside.strip.tileWidth >= TILE_SHORTEST
    && beside.strip.tileWidth * beside.strip.tileHeight > under.strip.tileWidth * under.strip.tileHeight ? beside : under;
  // Before a game (the lobby) the strip keeps its usual tiles, under the buttons, and the page may scroll.
  const contentTop = game ? placement.top : insets.top + TOP_ROOM;
  const traySize = game ? placement.die : naturalDie;

  function onLeave() {
    void m.table.leave().then(() => router.dismissTo("/"));
  }

  function roll() {
    if (!canRoll) return;
    // Only the dice that are not kept are thrown; the first roll of a turn throws them all.
    const thrown = rolled ? Array.from({ length: dice }, (_, index) => held[index] !== true).filter(Boolean).length : dice;
    playSfx(thrown <= 1 ? "diceRoll1" : thrown === 2 ? "diceRoll2" : "diceRollMany");
    m.dispatch({ type: "roll" });
  }

  function toggle(index: number) {
    if (!canHold) return;
    playSfx("diceClack", 0.25);
    m.dispatch({ type: "hold", index });
  }

  function score() {
    if (!canScore || !selected) return;
    m.dispatch({ type: "score", category: selected });
  }

  function onLanded() {
    if (game && isAllSame(game.dice) && game.rollsLeft < ROLLS_PER_TURN) setBurst((value) => value + 1);
  }

  function share() {
    shareTable(credentials.gameId, m.table.password);
  }

  function restart() {
    if (game?.phase === "playing") setConfirmRestart(true);
    else m.dispatch({ type: "start" });
  }

  let status = "";
  if (!game || over) status = "";
  else if (!inGame) status = t("dcWatching");
  else if (myTurn) status = !rolled ? t("dcRollFirst") : m.savedRoll ? t("dcPickOrSaved") : game.rollsLeft === 0 ? t("dcPickBox") : t("dcKeepHint");
  else if (current) status = t("dcTheirTurn", { name: current.name });

  let action: ReactNode = null;
  if (!game || over) {
    const seated = m.table.players.some((player) => player.id === youId);
    action = seated ? (
      <Pressable style={({ pressed }) => [styles.primary, pressed ? styles.pressed : null, paused ? styles.primaryOff : null]} disabled={paused} onPress={() => m.dispatch({ type: "start" })}>
        <Ionicons name={over ? "refresh" : "play"} size={20} color="#1c1917" />
        <Text style={styles.primaryText}>{over ? t("dcPlayAgain") : t("dcStart")}</Text>
      </Pressable>
    ) : null;
  } else if (myTurn && selected) {
    action = (
      <View style={styles.actionRow}>
        <Pressable style={({ pressed }) => [styles.primary, styles.scoreButton, pressed ? styles.pressed : null]} onPress={score}>
          <Text style={styles.primaryText} numberOfLines={1}>
            {t("dcScoreIt", { points: selectedPoints })}
          </Text>
        </Pressable>
        <Pressable style={styles.ghost} onPress={() => setSelected(null)} hitSlop={6}>
          <Ionicons name="close" size={20} color="#c8ceff" />
        </Pressable>
      </View>
    );
  } else if (myTurn) {
    action = (
      <Pressable
        style={({ pressed }) => [styles.primary, !canRoll ? styles.primaryOff : null, pressed && canRoll ? styles.pressed : null]}
        disabled={!canRoll}
        onPress={roll}
      >
        <Ionicons name="cube" size={20} color={canRoll ? "#1c1917" : "#5b5d70"} />
        <Text style={[styles.primaryText, !canRoll ? styles.primaryTextOff : null]}>
          {game.rollsLeft === 0 && !m.savedRoll ? t("dcPickBox") : t("dcRoll")}
        </Text>
        <RollPips left={game.rollsLeft} saved={rules === "maxi" ? m.saved : 0} />
      </Pressable>
    );
  }

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <View style={styles.stage}>
        <RoomLight />
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.content, { paddingTop: contentTop }]}
          showsVerticalScrollIndicator={false}
          onLayout={(e) => {
            const viewport = Math.round(e.nativeEvent.layout.height);
            setFit((value) => (value.viewport === viewport ? value : { ...value, viewport }));
          }}
        >
          <SeatStrip width={stripWidth} maxHeight={STRIP_MAX} size={game ? placement.strip : undefined} seats={seats} />
          {watchers.length > 0 ? (
            <Text style={styles.watchers} numberOfLines={1}>
              {t("dcWatchers", { names: watchers.map((player) => player.name).join(", ") })}
            </Text>
          ) : null}

          {game ? (
            <>
              <View style={styles.tray}>
                <View style={styles.trayRim} pointerEvents="none" />
                {over ? (
                  <View style={styles.podium}>
                    <Ionicons name="trophy" size={30} color="#f6d36b" />
                    <Text style={styles.podiumTitle}>
                      {game.winners.length > 1
                        ? t("dcTie", { points: totalOf(ranking[0], rules) })
                        : ranking[0]?.id === youId
                          ? t("dcYouWin", { points: totalOf(ranking[0], rules) })
                          : t("dcWins", { name: ranking[0]?.name ?? "", points: totalOf(ranking[0], rules) })}
                    </Text>
                    {rules !== "na" ? (
                      <Text style={styles.podiumSub}>
                        {`${t(rules === "maxi" ? "dcGameMaxi" : "dcGameSc")} · ${t("dcRounds", { n: rules === "maxi" ? 20 : 15 })}`}
                      </Text>
                    ) : null}
                    <View style={styles.podiumList}>
                      {ranking.map((player, index) => (
                        <View key={player.id} style={styles.podiumRow}>
                          <Text style={styles.podiumPlace}>{index + 1}</Text>
                          <Text style={styles.podiumName} numberOfLines={1}>{player.id === youId ? t("dcYou") : player.name}</Text>
                          {rules !== "na" && upperBonus(player, rules) > 0 ? (
                            <View style={styles.podiumBonus}>
                              <Text style={styles.podiumBonusText}>+{upperBonus(player, rules)}</Text>
                            </View>
                          ) : null}
                          <Text style={styles.podiumTotal}>{totalOf(player, rules)}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                ) : (
                  <>
                    <View style={styles.diceRow}>
                      {game.dice.map((face, index) => (
                        <TrayDie
                          key={index}
                          index={index}
                          face={face}
                          size={traySize}
                          held={rolled && held[index] === true}
                          rollKey={game.rolls}
                          blank={!rolled}
                          disabled={!canHold}
                          onPress={() => toggle(index)}
                          onLanded={index === 0 ? onLanded : undefined}
                        />
                      ))}
                    </View>
                    <Burst text={t(rules === "maxi" ? "dcMaxiCall" : "dcFiveCall")} burstKey={burst} />
                  </>
                )}
              </View>
              {viewed ? (
                <View
                  style={styles.cardWrap}
                  onLayout={(e) => {
                    const card = Math.round(e.nativeEvent.layout.height);
                    setFit((value) => (value.card === card ? value : { ...value, card }));
                  }}
                >
                  <Scorecard
                    title={viewed.id === youId ? t("dcYourCard") : t("dcCardOf", { name: viewed.name })}
                    player={viewed}
                    dice={game.dice}
                    rules={rules}
                    preview={preview}
                    selectable={canScore}
                    selected={canScore ? selected : null}
                    flashCategory={showing && showing.playerId === viewed.id ? showing.category : null}
                    onSelect={(category) => setSelected((value) => (value === category ? null : category))}
                  />
                </View>
              ) : null}
            </>
          ) : (
            <View style={styles.lobby}>
              <View style={styles.lobbyDice}>
                {Array.from({ length: dice }, (_, index) => {
                  const from = index - (dice - 1) / 2;
                  return (
                    <View key={index} style={{ transform: [{ rotate: `${from * 7}deg` }, { translateY: Math.abs(from) * 4 }] }}>
                      <DieFace face={6} size={dice > 5 ? 40 : 44} />
                    </View>
                  );
                })}
              </View>
              <Text style={styles.lobbyTitle}>{t(LOBBY[rules].title)}</Text>
              {LOBBY[rules].pill ? (
                <View style={styles.lobbyPill}>
                  <Text style={styles.lobbyPillText}>{t(LOBBY[rules].pill!)}</Text>
                </View>
              ) : null}
              <Text style={styles.lobbyText}>{t(LOBBY[rules].text)}</Text>
              <View style={styles.lobbyFacts}>
                {LOBBY[rules].facts.map((key) => (
                  <View key={key} style={styles.fact}>
                    <Ionicons name="sparkles" size={14} color="#f6d36b" />
                    <Text style={styles.factText}>{t(key)}</Text>
                  </View>
                ))}
              </View>
              {m.table.players.length < 2 ? (
                <Pressable style={styles.invite} onPress={share}>
                  <Ionicons name="person-add" size={18} color="#c8ceff" />
                  <Text style={styles.inviteText}>{t("inviteFriend")}</Text>
                </Pressable>
              ) : null}
            </View>
          )}
        </ScrollView>
        {/* The action sits under the scroll, beside the camera and mic buttons, so nothing covers the card.
            The turn hint goes over it, so nothing sits between the dice and the card either. */}
        <View style={styles.dockBar} pointerEvents="box-none">
          {action ? (
            <>
              {status ? (
                <Text style={[styles.dockHint, myTurn ? styles.dockHintMine : null]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8}>
                  {status}
                </Text>
              ) : null}
              {action}
            </>
          ) : (status ? (
            <View style={styles.dockStatus}>
              {current && !myTurn ? <View style={styles.dockDot} /> : null}
              <Text style={styles.dockStatusText} numberOfLines={2}>{status}</Text>
            </View>
          ) : null)}
        </View>
        {toast ? (
          <View style={[styles.toast, { top: insets.top + 8 }]} pointerEvents="none">
            <Text style={styles.toastText} numberOfLines={1}>{toast}</Text>
          </View>
        ) : null}

        <HomeButton />
        <View style={[styles.menu, { top: insets.top + 8 }]}>
          <TableMenu
            items={[
              { label: t("inviteFriend"), icon: "invite", onPress: share },
              { label: t("tableInfo"), icon: "info", onPress: () => setMenuSheet("info") },
              { label: t("rules"), icon: "rules", onPress: () => openRules(RULES_PAGE[rules]) },
              { label: t("winLog"), icon: "stats", onPress: () => setMenuSheet("log") },
              ...(isAdmin
                ? [
                    { label: paused ? t("resumeTable") : t("pauseTable"), icon: "pause" as const, onPress: () => onPause(!paused) },
                    ...(paused ? [] : [turnTimeItem(m.turnSeconds, (seconds) => m.dispatch({ type: "turnTime", seconds }))]),
                    ...(game ? [{ label: t("restartGame"), icon: "restart" as const, onPress: restart }] : []),
                  ]
                : []),
              { label: t("leaveGame"), icon: "leave", danger: true, onPress: onLeave },
            ]}
          />
        </View>

        <Modal visible={menuSheet != null} transparent animationType="fade" onRequestClose={() => setMenuSheet(null)}>
          <Pressable style={styles.sheetBackdrop} onPress={() => setMenuSheet(null)}>
            <Pressable style={styles.sheet} onPress={() => {}}>
              {menuSheet === "info" ? (
                <>
                  <Text style={styles.sheetTitle}>{t("tableInfo")}</Text>
                  <CopyField label={t("tableId")} value={credentials.gameId} />
                  {m.table.password ? <CopyField label={t("password")} value={m.table.password} /> : null}
                  <Pressable style={styles.cancel} onPress={share}>
                    <Text style={styles.cancelText}>{t("inviteFriend")}</Text>
                  </Pressable>
                </>
              ) : (
                <>
                  <Text style={styles.sheetTitle}>{t("winLog")}</Text>
                  {m.log.length === 0 ? <Text style={styles.statsLine}>{t("winLogEmpty")}</Text> : [...m.log].reverse().slice(0, 12).map((entry, index) => (
                    <Text key={index} style={styles.statsLine}>
                      {entry.scores.map((line, at) => (
                        <Text key={at} style={line.left ? styles.logLeft : entry.winners.includes(line.name) ? styles.logWinner : null}>
                          {at > 0 ? " · " : ""}
                          {!line.left && entry.winners.includes(line.name) ? "🏆 " : ""}
                          {`${line.name} ${line.total}`}
                          {line.left ? ` (${t("dcLeft")})` : ""}
                        </Text>
                      ))}
                    </Text>
                  ))}
                  <Pressable style={styles.cancel} onPress={() => setMenuSheet(null)}>
                    <Text style={styles.cancelText}>{t("cancel")}</Text>
                  </Pressable>
                </>
              )}
            </Pressable>
          </Pressable>
        </Modal>

        <Modal visible={seatSheet != null} transparent animationType="fade" onRequestClose={() => setSeatSheet(null)}>
          <Pressable style={styles.sheetBackdrop} onPress={() => setSeatSheet(null)}>
            <Pressable style={styles.sheet} onPress={() => {}}>
              {seatSheet ? (
                <>
                  <Text style={styles.sheetTitle}>{seatSheet.name}</Text>
                  {seatSheet.blocked ? null : (
                    <>
                      <Pressable style={styles.cancel} onPress={() => { video.toggleMute(seatSheet.id); setSeatSheet(null); }}>
                        <Text style={styles.cancelText}>{video.muted.has(seatSheet.id) ? t("unmuteSeat") : t("muteSeat")}</Text>
                      </Pressable>
                      <Pressable style={styles.cancel} onPress={() => { video.toggleHide(seatSheet.id); setSeatSheet(null); }}>
                        <Text style={styles.cancelText}>{video.hidden.has(seatSheet.id) ? t("showVideo") : t("hideVideo")}</Text>
                      </Pressable>
                    </>
                  )}
                  <SeatSafety
                    credentials={credentials}
                    targetId={seatSheet.id}
                    targetName={seatSheet.name}
                    blocked={seatSheet.blocked === true}
                    onRemove={isAdmin ? () => m.table.removePlayer(seatSheet.id) : undefined}
                    onClose={() => setSeatSheet(null)}
                  />
                </>
              ) : null}
            </Pressable>
          </Pressable>
        </Modal>

        <ConfirmDialog
          visible={confirmRestart}
          title={t("restartGame")}
          message={t("restartSure")}
          dismissLabel={t("cancel")}
          onDismiss={() => setConfirmRestart(false)}
          confirmLabel={t("restartYes")}
          confirmTone="danger"
          onConfirm={() => {
            setConfirmRestart(false);
            m.dispatch({ type: "start" });
          }}
        />
        <TableHold top={insets.top + 56} paused={paused} idleCloseAt={m.table.idleCloseAt} serverNow={m.table.serverNow} isAdmin={isAdmin} onPause={onPause} />
        {error ? <ErrorBanner message={tableError(error, errorCode, DICE_ERRORS)} onClose={onDismissError} /> : null}
        {video.videoNotice ? <VideoNotice message={video.videoNotice} onClose={video.dismissVideoNotice} /> : null}
        <CameraButton on={video.cameraOn} held={paused} onToggle={video.setCamera} />
        <TalkButton on={video.micOn} onTalk={video.setMic} />
      </View>
      <TableFooter showAd={showAd} />
    </View>
  );
}

const styles = {
  ...tableStyles,
  ...StyleSheet.create({
    scroll: { flex: 1 },
    content: { paddingHorizontal: 16, paddingBottom: CONTENT_BOTTOM, gap: GAP, alignSelf: "center", width: "100%", maxWidth: 520 },
    strip: { gap: 10, paddingHorizontal: 2, paddingVertical: 2, flexGrow: 1, justifyContent: "center" },
    chip: { width: 60, alignItems: "center", gap: 4 },
    chipGone: { opacity: 0.4 },
    chipCircle: {
      width: 48,
      height: 48,
      borderRadius: 24,
      borderWidth: 2,
      borderColor: "rgba(246,211,107,0.55)",
      backgroundColor: "#1c1917",
      backgroundImage: "linear-gradient(180deg, #2c2724 0%, #1c1917 55%, #121010 100%)",
      alignItems: "center",
      justifyContent: "center",
    },
    chipActive: { borderColor: "#86e3c4", boxShadow: "0 0 0 1px #86e3c4, 0 0 14px rgba(134,227,196,0.55)" },
    chipWinner: { borderColor: "#f6d36b", boxShadow: "0 0 16px rgba(246,211,107,0.6)" },
    chipClip: { width: "100%", height: "100%", borderRadius: 24, overflow: "hidden", alignItems: "center", justifyContent: "center" },
    chipInitial: { color: "#fafaf9", fontSize: 20, fontWeight: "800" },
    crown: {
      position: "absolute",
      top: -6,
      right: -6,
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: "#f6d36b",
      alignItems: "center",
      justifyContent: "center",
    },
    chipName: { color: "#a6a8c8", fontSize: 12, fontWeight: "700", maxWidth: 60 },
    chipNameBelowScore: { marginTop: 6 },
    chipNameOn: { color: "#f7f7fc" },
    chipScore: {
      position: "absolute",
      bottom: -9,
      alignSelf: "center",
      minWidth: 32,
      paddingHorizontal: 5,
      paddingVertical: 1,
      borderRadius: 8,
      backgroundColor: "#1d2038",
      borderWidth: 1,
      borderColor: "rgba(200,206,255,0.25)",
    },
    chipScoreOn: { backgroundColor: "#c8ceff", borderColor: "#c8ceff" },
    chipScoreText: { color: "#c8ceff", fontSize: 12, fontWeight: "900", textAlign: "center", fontVariant: ["tabular-nums"] },
    chipScoreTextOn: { color: "#171b35" },
    watchers: { color: "#73758b", fontSize: 12, lineHeight: WATCHERS_LINE, textAlign: "center", marginTop: -4 },
    tray: {
      borderRadius: 24,
      paddingHorizontal: 14,
      paddingTop: TRAY_TOP,
      paddingBottom: TRAY_BOTTOM,
      backgroundColor: "#0f3a31",
      backgroundImage: "radial-gradient(ellipse at 50% 30%, #1d6b58 0%, #124638 55%, #0b2c25 100%)",
      borderWidth: TRAY_BORDER,
      borderColor: "#6b4a26",
      boxShadow: "inset 0 6px 18px rgba(0,0,0,0.55), 0 10px 24px rgba(0,0,0,0.5)",
      justifyContent: "center",
      overflow: "hidden",
    },
    trayRim: {
      position: "absolute", left: 0, right: 0, top: 0, bottom: 0,
      borderRadius: 23,
      borderWidth: 1,
      borderColor: "rgba(246,211,107,0.28)",
    },
    diceRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" },
    burst: { position: "absolute", left: 0, right: 0, top: 34, alignItems: "center" },
    burstText: {
      color: "#f6d36b",
      fontSize: 34,
      fontWeight: "900",
      letterSpacing: 1,
      textShadowColor: "rgba(0,0,0,0.65)",
      textShadowOffset: { width: 0, height: 3 },
      textShadowRadius: 8,
    },
    podium: { alignItems: "center", gap: 8, paddingBottom: 6 },
    podiumTitle: { color: "#f7f7fc", fontSize: 20, fontWeight: "900", textAlign: "center" },
    podiumSub: { color: "#a6dcc6", fontSize: 12, fontWeight: "800", letterSpacing: 1, textTransform: "uppercase", marginTop: -4 },
    podiumBonus: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: 8, backgroundColor: "rgba(134,227,196,0.18)" },
    podiumBonusText: { color: "#86e3c4", fontSize: 11, fontWeight: "900", fontVariant: ["tabular-nums"] },
    podiumList: { alignSelf: "stretch", gap: 4 },
    podiumRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 10, backgroundColor: "rgba(0,0,0,0.22)" },
    podiumPlace: { color: "#f6d36b", fontWeight: "900", width: 16, textAlign: "center" },
    podiumName: { color: "#f7f7fc", fontWeight: "800", flex: 1 },
    podiumTotal: { color: "#f7f7fc", fontWeight: "900", fontVariant: ["tabular-nums"] },
    status: { color: "#a6a8c8", fontSize: 14, lineHeight: 19, fontWeight: "700", textAlign: "center" },
    statusMine: { color: "#86e3c4" },
    cardWrap: {},
    lobby: {
      marginTop: 8,
      alignItems: "center",
      gap: 12,
      padding: 22,
      borderRadius: 26,
      backgroundColor: "rgba(20, 23, 42, 0.86)",
      borderWidth: 1,
      borderColor: "rgba(205, 210, 255, 0.16)",
    },
    lobbyDice: { flexDirection: "row", gap: 6, marginBottom: 6 },
    lobbyTitle: { color: "#f7f7fc", fontSize: 26, fontWeight: "900" },
    lobbyPill: {
      marginTop: -6,
      paddingHorizontal: 12,
      paddingVertical: 4,
      borderRadius: 12,
      backgroundColor: "rgba(168, 178, 255, 0.14)",
      borderWidth: 1,
      borderColor: "rgba(168, 178, 255, 0.35)",
    },
    lobbyPillText: { color: "#c8ceff", fontSize: 12, fontWeight: "900", letterSpacing: 0.8, textTransform: "uppercase" },
    lobbyText: { color: "#a6a8c8", fontSize: 15, textAlign: "center", lineHeight: 21 },
    lobbyFacts: { alignSelf: "stretch", gap: 8, marginTop: 4 },
    fact: { flexDirection: "row", alignItems: "center", gap: 8 },
    factText: { color: "#dfe2ff", fontSize: 14, fontWeight: "600", flexShrink: 1 },
    invite: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginTop: 6,
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 14,
      backgroundColor: "rgba(168, 178, 255, 0.12)",
      borderWidth: 1,
      borderColor: "rgba(168, 178, 255, 0.28)",
    },
    inviteText: { color: "#f7f7fc", fontWeight: "800" },
    dockStatus: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 6 },
    dockDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: "#86e3c4", boxShadow: "0 0 10px rgba(134,227,196,0.8)" },
    dockStatusText: { color: "#dfe2ff", fontSize: 15, fontWeight: "800", flexShrink: 1 },
    dockBar: { height: 84, paddingLeft: 16, paddingRight: 144, justifyContent: "center", gap: 4 },
    // Two short lines over the action at most: 2 × 14 + 4 + the 52 of the button fill the bar's 84.
    dockHint: { color: "#a6a8c8", fontSize: 12, lineHeight: 14, fontWeight: "700", paddingHorizontal: 6 },
    dockHintMine: { color: "#86e3c4" },
    actionRow: { flexDirection: "row", gap: 8, alignItems: "center" },
    primary: {
      height: 52,
      borderRadius: 26,
      paddingHorizontal: 20,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
      backgroundColor: "#f6d36b",
      backgroundImage: "linear-gradient(180deg, #ffe28c 0%, #f6d36b 50%, #d9ae3e 100%)",
      boxShadow: "0 8px 18px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.6)",
    },
    scoreButton: {
      flex: 1,
      backgroundColor: "#86e3c4",
      backgroundImage: "linear-gradient(180deg, #a6f0d6 0%, #86e3c4 50%, #5cc6a3 100%)",
    },
    primaryOff: { backgroundColor: "#2a2d44", backgroundImage: "none", boxShadow: "none" },
    pressed: { transform: [{ scale: 0.97 }] },
    primaryText: { color: "#1c1917", fontSize: 17, fontWeight: "900", flexShrink: 1 },
    primaryTextOff: { color: "#8b8da3" },
    ghost: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(20,23,42,0.9)",
      borderWidth: 1,
      borderColor: "rgba(168,178,255,0.35)",
    },
    pips: { flexDirection: "row", alignItems: "center", gap: 4 },
    logWinner: { color: "#f6d36b", fontWeight: "900" },
    logLeft: { opacity: 0.55 },
    savedChip: { marginLeft: 4, paddingHorizontal: 6, paddingVertical: 1, borderRadius: 8, backgroundColor: "#1c1917" },
    savedText: { color: "#f6d36b", fontSize: 12, fontWeight: "900", fontVariant: ["tabular-nums"] },
    rollPip: { width: 8, height: 8, borderRadius: 4, backgroundColor: "rgba(28,25,23,0.22)" },
    rollPipOn: { backgroundColor: "#1c1917" },
    toast: {
      position: "absolute",
      left: 64,
      right: 64,
      zIndex: 9,
      alignItems: "center",
    },
    toastText: {
      color: "#1c1917",
      backgroundColor: "#f6d36b",
      overflow: "hidden",
      borderRadius: 14,
      paddingHorizontal: 14,
      paddingVertical: 8,
      fontWeight: "900",
      fontSize: 14,
    },
    rulesTable: { gap: 4 },
    rulesLine: { color: "#dfe2ff", fontSize: 13, lineHeight: 18 },
  }),
};
