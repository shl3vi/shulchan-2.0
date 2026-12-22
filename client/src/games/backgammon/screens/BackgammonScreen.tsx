import { useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTableAdAllowed } from "@/ads/placement";
import { SeatSafety } from "@/game/SeatSafety";
import { TableHold } from "@/game/TableHold";
import { playSfx } from "@/game/sfx";
import type { Credentials } from "@/game/types";
import type { Color, Move } from "@/games/backgammon/model/board";
import { BACKGAMMON_ERRORS } from "@/games/backgammon/model/errors";
import { useBackgammon, type BoardChange } from "@/games/backgammon/model/useBackgammon";
import { BackgammonBoard, DiceCup } from "@/games/backgammon/screens/BackgammonBoard";
import { checkerPlace } from "@/games/backgammon/screens/diceSound";
import { t } from "@/i18n";
import { SeatVideo } from "@/media/SeatVideo";
import { useTableVideo } from "@/media/useTableVideo";
import { CameraButton, RoomLight, TableMenu, TalkButton, turnTimeItem } from "@/table/TableControls";
import { CopyField, ErrorBanner, HomeButton, PlayerCircle, shareTable, TableFooter, tableError, VideoNotice } from "@/table/TableParts";
import { tableStyles } from "@/table/tableStyles";
import { useBlockedVideo } from "@/table/useBlockedVideo";
import { ConfirmDialog } from "@/ui/ConfirmDialog";
import { openRules } from "@/table/openRules";

/**
 * How much too short the stage is for the dice cup, its "Tap to roll" line and the camera and mic buttons to
 * stand one above the other. Above 0 it is a phone browser with the "Get the app" bar open. The seats, the board at 360 wide and
 * the gaps take 617; a wider stage has a taller board.
 */
function roomMissing(width: number, height: number) {
  return 617 + (Math.min(width, 520) - 360) * 0.64 - height;
}

/** Missing this much, the cup itself would leave the screen, so the seats shrink: an iPhone app's small window on an iPad. */
const TINY = 70;

/**
 * The flat (2D) backgammon table. It draws what `useBackgammon` holds and sends intents back
 * through `dispatch`. Game logic lives in the model, never here: a 3D table would replace this
 * file and keep the model as it is.
 */
export function BackgammonScreen({ credentials }: { credentials: Credentials }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [info, setInfo] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const [confirmRestart, setConfirmRestart] = useState(false);
  const [seat, setSeat] = useState(false);
  const [missing, setMissing] = useState(0);
  const short = missing > 0;
  const tiny = missing > TINY;
  const [rolling, setRolling] = useState(false);
  const [cupFaces, setCupFaces] = useState<number[]>([]);
  const showAd = useTableAdAllowed(false);

  // Sounds and the dice cup follow what the model reports. The model plays nothing itself.
  function onChange(change: BoardChange) {
    if (change.won) playSfx("applause");
    if (!change.remote || change.first) return;
    if (change.rolled && !rolling) {
      setCupFaces(change.rolled);
      setRolling(true);
    }
    // A single move slides on the board, which plays its sound when it lands (onLand below).
    if (change.moved && !change.single) checkerPlace();
  }

  const m = useBackgammon(onChange);
  const { game, myColor, actor, won, waiting, paused, wins, selected } = m;
  const iPlay = m.myTurn;
  const gameId = credentials.gameId;
  const { password, idleCloseAt, serverNow, error, errorCode } = m.table;
  const isAdmin = m.you.isAdmin;
  const youName = m.you.name;
  const otherName = m.other?.name ?? "";
  const otherId = m.other?.id;
  const otherBlocked = m.other?.blocked === true;
  const winnerName = game.winner == null ? "" : game.winner === myColor ? youName : otherName;

  const video = useTableVideo(credentials, paused, "backgammon");
  useBlockedVideo(video.holdOff, m.table.players);
  const topTrack = otherId ? video.tracks.get(otherId) : undefined;
  const bottomTrack = m.you.id ? video.tracks.get(m.you.id) : undefined;
  const topVideo = topTrack ? <SeatVideo track={topTrack} closing={otherId ? video.closing.has(otherId) : false} /> : undefined;
  const bottomVideo = bottomTrack ? <SeatVideo track={bottomTrack} closing={m.you.id ? video.closing.has(m.you.id) : false} /> : undefined;
  const { micOn, cameraOn, setMic, setCamera, videoNotice } = video;
  const otherMuted = otherId ? video.muted.has(otherId) : false;
  const otherHidden = otherId ? video.hidden.has(otherId) : false;
  const onDismissVideo = video.dismissVideoNotice;
  const onPause = m.table.setPaused;
  const onDismissError = m.table.dismissError;
  const setSelected = m.select;

  function onMuteOther() {
    if (otherId) video.toggleMute(otherId);
  }

  function onHideOther() {
    if (otherId) video.toggleHide(otherId);
  }

  function onLeave() {
    void m.table.leave().then(() => router.dismissTo("/"));
  }

  function restartGame() {
    if (!m.inPlay) {
      m.dispatch({ type: "restart" });
      return;
    }
    setConfirmRestart(true);
  }

  function share() {
    shareTable(gameId, password);
  }

  function onMove(chosen: Move) {
    m.dispatch({ type: "move", ...chosen });
  }

  function seatAttention(actorColor: Color | null, mine: Color | null, self: boolean): "roll" | "play" | null {
    if (waiting || won || actorColor == null || mine == null) return null;
    const active = self ? actorColor === mine : actorColor !== mine;
    if (!active) return null;
    if (game.phase === "roll" || game.phase === "opening") return "roll";
    if (game.phase === "move") return "play";
    return null;
  }

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <View
        style={styles.stage}
        onLayout={(event) => {
          const { width, height } = event.nativeEvent.layout;
          setMissing(roomMissing(width, height));
        }}
      >
        <RoomLight />
        <View style={[styles.bgColumn, { paddingTop: insets.top + 52 }]}>
          <View style={[styles.seatRow, ((actor != null && actor !== myColor) || (won && game.winner !== myColor)) && styles.seatOn]}>
            <Pressable disabled={!otherId} onPress={() => setSeat(true)}>
              <PlayerCircle
                name={otherName}
                video={topVideo}
                celebrate={won && game.winner !== myColor}
                attention={seatAttention(actor, myColor, false)}
                clock={actor != null && actor !== myColor ? m.clock : null}
                small={tiny}
              />
            </Pressable>
          </View>
          <View style={styles.boardAnchor}>
            <BackgammonBoard game={game} perspective={myColor} selected={selected} enabled={iPlay} legal={m.legal} bare={waiting} onShare={share} onSelect={setSelected} onMove={onMove} onLand={(kind) => (kind === "hit" ? playSfx("checkerHit") : checkerPlace())} onAgain={won && !paused ? () => m.dispatch({ type: "restart" }) : undefined} />
            {won || waiting ? null : <View style={styles.diceCup}>
              <DiceCup
                faces={rolling ? cupFaces : game.shown}
                rolling={rolling}
                prompt={m.canRoll && !rolling}
                onRoll={m.canRoll && !rolling ? () => m.dispatch({ type: "roll" }) : undefined}
                onDone={() => setRolling(false)}
              />
            </View>}
            {won ? (
              <Text style={styles.winCaption}>
                {t("bgWon", { name: winnerName, color: t(game.winner === "white" ? "bgLight" : "bgDark"), points: game.score })}
              </Text>
            ) : null}
            {waiting || !m.canAnswer ? null : <View style={styles.tools}>
              <Pressable style={styles.tool} onPress={() => m.dispatch({ type: "answer", accept: true })}>
                <Text style={styles.toolText}>{t("takeDouble")}</Text>
              </Pressable>
              <Pressable style={styles.tool} onPress={() => m.dispatch({ type: "answer", accept: false })}>
                <Text style={styles.toolText}>{t("passDouble")}</Text>
              </Pressable>
            </View>}
          </View>
          {/* On a short screen (a phone browser) this row slides over the dice cup and the double buttons. Nothing in it
              is tapped, so taps go through to them. */}
          <View pointerEvents="none" style={[styles.seatRow, ((actor != null && actor === myColor) || (won && game.winner === myColor)) && styles.seatOn]}>
            <PlayerCircle
              name={youName}
              video={bottomVideo}
              nameAbove
              celebrate={won && game.winner === myColor}
              attention={seatAttention(actor, myColor, true)}
              clock={actor != null && actor === myColor ? m.clock : null}
              small={tiny}
            />
          </View>
        </View>
        <HomeButton />
        <View style={[styles.menu, { top: insets.top + 8 }]}>
          <TableMenu
            items={[
              { label: t("inviteFriend"), icon: "invite", onPress: share },
              { label: t("tableInfo"), icon: "info", onPress: () => setInfo(true) },
              { label: t("rules"), icon: "rules", onPress: () => openRules("backgammon") },
              { label: t("winLog"), icon: "stats", onPress: () => setLogOpen(true) },
              ...(isAdmin
                ? [
                    { label: paused ? t("resumeTable") : t("pauseTable"), icon: "pause" as const, onPress: () => onPause(!paused) },
                    ...(paused ? [] : [turnTimeItem(m.turnSeconds, (seconds) => m.dispatch({ type: "turnTime", seconds }))]),
                    { label: t("restartGame"), icon: "restart" as const, onPress: restartGame },
                  ]
                : []),
              {
                label: t("leaveGame"),
                icon: "leave",
                danger: true,
                onPress: onLeave,
              },
            ]}
          />
        </View>
        <Modal visible={logOpen} transparent animationType="fade" onRequestClose={() => setLogOpen(false)}>
          <Pressable style={styles.sheetBackdrop} onPress={() => setLogOpen(false)}>
            <Pressable style={styles.sheet} onPress={() => {}}>
              <Text style={styles.sheetTitle}>{t("winLog")}</Text>
              {(wins ?? []).length === 0 ? <Text style={styles.statsLine}>{t("winLogEmpty")}</Text> : (wins ?? []).map((entry, index) => {
                const winnerName = entry.winner === "white" ? entry.whiteName : entry.blackName;
                return (
                  <Text key={`${index}-${entry.points}`} style={styles.statsLine}>
                    {`${entry.whiteName} (${t("bgLight")}), ${entry.blackName} (${t("bgDark")}), ${winnerName}, ${entry.points}`}
                  </Text>
                );
              })}
              <Pressable style={styles.cancel} onPress={() => setLogOpen(false)}>
                <Text style={styles.cancelText}>{t("cancel")}</Text>
              </Pressable>
            </Pressable>
          </Pressable>
        </Modal>
        <Modal visible={info} transparent animationType="fade" onRequestClose={() => setInfo(false)}>
          <Pressable style={styles.sheetBackdrop} onPress={() => setInfo(false)}>
            <Pressable style={styles.sheet} onPress={() => {}}>
              <Text style={styles.sheetTitle}>{t("tableInfo")}</Text>
              <CopyField label={t("tableId")} value={gameId} />
              {password ? <CopyField label={t("password")} value={password} /> : null}
              <Pressable style={styles.cancel} onPress={share}>
                <Text style={styles.cancelText}>{t("inviteFriend")}</Text>
              </Pressable>
            </Pressable>
          </Pressable>
        </Modal>
        <Modal visible={seat} transparent animationType="fade" onRequestClose={() => setSeat(false)}>
          <Pressable style={styles.sheetBackdrop} onPress={() => setSeat(false)}>
            <Pressable style={styles.sheet} onPress={() => {}}>
              <Text style={styles.sheetTitle}>{otherName}</Text>
              {otherBlocked ? null : (
                <Pressable
                  style={styles.cancel}
                  onPress={() => {
                    onMuteOther();
                    setSeat(false);
                  }}
                >
                  <Text style={styles.cancelText}>{otherMuted ? t("unmuteSeat") : t("muteSeat")}</Text>
                </Pressable>
              )}
              {otherBlocked ? null : (
                <Pressable
                  style={styles.cancel}
                  onPress={() => {
                    onHideOther();
                    setSeat(false);
                  }}
                >
                  <Text style={styles.cancelText}>{otherHidden ? t("showVideo") : t("hideVideo")}</Text>
                </Pressable>
              )}
              {otherId ? (
                <SeatSafety
                  credentials={credentials}
                  targetId={otherId}
                  targetName={otherName}
                  blocked={otherBlocked}
                  onRemove={isAdmin ? () => m.table.removePlayer(otherId) : undefined}
                  onClose={() => setSeat(false)}
                />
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
            m.dispatch({ type: "restart" });
          }}
        />
        <TableHold top={insets.top + 56} paused={paused} idleCloseAt={idleCloseAt} serverNow={serverNow} isAdmin={isAdmin} onPause={onPause} />
        {error ? <ErrorBanner message={tableError(error, errorCode, BACKGAMMON_ERRORS)} onClose={onDismissError} /> : null}
        {videoNotice ? <VideoNotice message={videoNotice} onClose={onDismissVideo} /> : null}
        <CameraButton on={cameraOn} held={paused} left={short} onToggle={setCamera} />
        <TalkButton on={micOn} left={short} onTalk={setMic} />
      </View>
      <TableFooter showAd={showAd} />
    </View>
  );
}

const styles = {
  ...tableStyles,
  ...StyleSheet.create({
    players: { flex: 1, alignItems: "center", justifyContent: "space-between", paddingBottom: 28 },
    bgColumn: { flex: 1, justifyContent: "space-between", paddingBottom: 64 },
    seatRow: { alignItems: "center", opacity: 0.55 },
    seatOn: { opacity: 1 },
    tools: {
      position: "absolute",
      left: 8,
      right: 96,
      bottom: -64,
      height: 78,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "flex-start",
      gap: 8,
    },
    tool: { backgroundColor: "#f6d36b", borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8 },
    toolText: { color: "#1c1917", fontWeight: "900" },
    turnLabel: { color: "#f6d36b", fontWeight: "800" },
    winCaption: {
      position: "absolute",
      left: 8,
      right: 8,
      bottom: -36,
      color: "#f6d36b",
      textAlign: "center",
      fontSize: 18,
      fontWeight: "800",
    },
    boardAnchor: { position: "relative" },
    diceCup: { position: "absolute", right: 10, bottom: -94, zIndex: 4 },
  }),
};
