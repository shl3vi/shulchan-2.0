import { useCallback, useRef, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, TextInput, View, type TextInputInstance } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as AppleAuthentication from "expo-apple-authentication";
import { Image } from "expo-image";
import { useFocusEffect, useRouter } from "expo-router";
import { errorCode, errorText, openTableOf, type OpenTable } from "@/game/errors";
import { useGameSession } from "@/game/GameSession";
import { nameProblem, playerName } from "@/game/name";
import { saveName, useSavedName } from "@/game/nameStore";
import { loadRemoteConfig, updateMode } from "@/game/remoteConfig";
import { useRemoteConfig } from "@/game/UpdateNotice";
import { useHost } from "@/game/useHost";
import { gameList, games, type GameKind } from "@/games/registry";
import { isRtl, t } from "@/i18n";
import { useCanHost } from "@/pwa/install";
import { InstallSteps } from "@/pwa/InstallSteps";
import { ConfirmDialog } from "@/ui/ConfirmDialog";
import { LobbyPage } from "@/ui/lobby/LobbyPage";
import { lobby } from "@/ui/lobby/lobbyStyles";
import { NameSheet, PlayingAs } from "@/ui/NameEditor";
import { PasswordSignIn } from "@/ui/PasswordSignIn";

/**
 * Opening a table is for signed-in hosts, in the phone app, the installed web app, or a browser on an iPhone while an
 * admin allows it. Any other browser tab is asked to install first.
 */
export default function CreateTableRoute() {
  const canHost = useCanHost();
  // A tab can stay open for days, so the admin's switch is read again whenever this page comes into view.
  useFocusEffect(useCallback(() => {
    if (Platform.OS !== "web") return;
    const read = () => {
      if (!document.hidden) void loadRemoteConfig();
    };
    read();
    document.addEventListener("visibilitychange", read);
    return () => document.removeEventListener("visibilitychange", read);
  }, []));
  if (canHost === null) return null;
  if (!canHost) return <LobbyPage title={t("createTable")}><InstallSteps /></LobbyPage>;
  return <CreateTableScreen />;
}

/** Names the host's open table and what closing it means for anyone still there. */
function openTableMessage(open: OpenTable) {
  const game = Object.hasOwn(games, open.kind) ? t(games[open.kind as GameKind].lobby.title) : open.kind;
  const message = t("tableOpenMessage", { game, id: open.id });
  return open.players > 0 ? `${message} ${t("tableOpenPlayers")}` : message;
}

/** "Create a new table": sign in if needed, pick a game, set its options, and sit down at it. */
function CreateTableScreen() {
  const router = useRouter();
  const session = useGameSession();
  const account = useHost();
  const { host, loaded, busy, error, setBusy, setError } = account;
  useRemoteConfig();
  const align = isRtl() ? "right" : "left";
  const saved = useSavedName();
  const [kind, setKind] = useState<GameKind | null>(null);
  /** What the chosen game's opening form reports. Null while it is not valid. */
  const [settings, setSettings] = useState<object | null>(null);
  /** What was typed in the name field. Untouched, it starts with the sign-in's first name. */
  const [typedName, setName] = useState<string | null>(null);
  const [nameMissing, setNameMissing] = useState(false);
  const [editingName, setEditingName] = useState(false);
  /** The host's table that is still open, while they choose whether to close it for this one. */
  const [openTable, setOpenTable] = useState<OpenTable | null>(null);
  const nameInput = useRef<TextInputInstance>(null);
  const accountName = playerName(host?.name?.trim().split(/\s+/)[0] ?? "");
  const name = typedName ?? accountName ?? "";
  const game = kind ? games[kind] : null;

  function pick(next: GameKind | null) {
    setKind(next);
    setSettings(null);
    setError(null);
  }

  /** `replace` is the host's open table, once they agreed to close it for this one. */
  async function create(replace?: string) {
    setOpenTable(null);
    if (updateMode() === "force" || !kind) return;
    const seatedName = saved.name ?? playerName(name);
    if (!seatedName) {
      setNameMissing(true);
      setError(nameProblem(name) === "blocked" ? t("nameRejected") : t("nameLength"));
      nameInput.current?.focus();
      return;
    }
    setNameMissing(false);
    setError(null);
    setBusy(true);
    try {
      if (!host || !settings) return;
      await session.createAndSit(seatedName, host.token, kind, settings, replace);
      if (!saved.name) await saveName(seatedName);
      // The table takes this page's place, so leaving the table lands on home.
      router.replace({ pathname: "/table", params: { kind } });
    } catch (cause) {
      // One table per host: ask before the open one closes.
      const open = openTableOf(cause);
      if (open) {
        setOpenTable(open);
        return;
      }
      if (errorCode(cause) === "sign-in-needed") {
        pick(null);
        await account.setHost(null);
        return;
      }
      setError(errorText(cause));
    } finally {
      setBusy(false);
    }
  }

  const footer = host && game ? (
    <>
      <Pressable
        style={({ pressed }) => [lobby.deal, (busy || settings == null) && lobby.dealBusy, pressed && lobby.pressed]}
        disabled={busy || settings == null}
        onPress={() => void create()}
        accessibilityRole="button"
      >
        <Text style={lobby.dealText}>{busy ? t("shuffling") : t("dealMeIn")}</Text>
      </Pressable>
      {error ? <Text style={[lobby.error, { textAlign: align }]}>{error}</Text> : null}
    </>
  ) : null;

  return (
    <LobbyPage
      title={game ? t(game.lobby.title) : t("createTable")}
      onBack={kind ? () => pick(null) : undefined}
      footer={footer}
      overlay={
        <>
          <NameSheet visible={editingName} saved={saved.name} onClose={() => setEditingName(false)} />
          <ConfirmDialog
            visible={openTable != null}
            title={t("tableOpenTitle")}
            message={openTable ? openTableMessage(openTable) : ""}
            dismissLabel={t("cancel")}
            onDismiss={() => setOpenTable(null)}
            confirmLabel={t("tableOpenReplace")}
            confirmTone="danger"
            onConfirm={() => openTable && void create(openTable.id)}
          />
        </>
      }
    >
      {loaded && !host ? (
        <View style={lobby.felt}>
          <Text style={[styles.signInHint, { textAlign: align }]}>{t("signInToCreate")}</Text>
          <View style={styles.signInChoices}>
            <Pressable
              style={[styles.google, isRtl() && styles.rowRtl, busy && lobby.dealBusy]}
              disabled={busy}
              onPress={() => void account.signIn()}
              accessibilityRole="button"
            >
              <Image source={require("../../assets/images/google-g.png")} style={styles.googleG} contentFit="contain" />
              <Text style={styles.googleText}>{t("signInGoogle")}</Text>
            </Pressable>
            {Platform.OS === "ios" ? (
              // Apple draws this one itself, with its own logo and words in the phone's language.
              <View style={busy && lobby.dealBusy} pointerEvents={busy ? "none" : "auto"}>
                <AppleAuthentication.AppleAuthenticationButton
                  buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
                  buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
                  cornerRadius={20}
                  style={styles.apple}
                  onPress={() => void account.signInApple()}
                />
              </View>
            ) : null}
          </View>
          <PasswordSignIn busy={busy} onSubmit={account.signInPassword} />
          {error ? <Text style={[lobby.error, { textAlign: align }]}>{error}</Text> : null}
        </View>
      ) : null}
      {host && !game ? (
        <View style={[styles.kindGrid, isRtl() && styles.kindGridRtl]}>
          {gameList().map(([gameKind, entry]) => (
            <Pressable
              key={gameKind}
              style={({ pressed }) => [styles.kindCard, pressed && lobby.pressed]}
              onPress={() => pick(gameKind)}
              accessibilityRole="button"
            >
              <View style={styles.kindIcon}>
                <Ionicons name={entry.lobby.icon} size={entry.lobby.iconSize} color="#f3a66f" />
              </View>
              <Text style={styles.kindTitle} numberOfLines={2}>{t(entry.lobby.title)}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {host && game && kind ? (
        <View style={lobby.felt}>
          {!saved.loaded ? null : saved.name ? <PlayingAs name={saved.name} onChange={() => setEditingName(true)} /> : <>
            <Text style={[lobby.label, { textAlign: align }]}>{t("yourName")}</Text>
            <TextInput
              ref={nameInput}
              style={[lobby.input, { textAlign: align }, nameMissing && lobby.inputMissing]}
              value={name}
              onChangeText={(value) => {
                setName(value);
                if (value.trim().length > 0) setNameMissing(false);
              }}
              autoCapitalize="words"
              placeholder={t("enterYourName")}
              placeholderTextColor="#73758b"
              maxLength={24}
            />
            <Text style={[lobby.nameHint, { textAlign: align }]}>
              {accountName && name.trim() === accountName ? t("nameFromAccount") : t("nameRemembered")}
            </Text>
          </>}
          <game.OpenOptions key={kind} onChange={setSettings} />
        </View>
      ) : null}
    </LobbyPage>
  );
}

const styles = StyleSheet.create({
  rowRtl: { flexDirection: "row-reverse" },
  signInHint: { color: "#E3E3E3", fontSize: 15, marginBottom: 4 },
  signInChoices: { gap: 8, marginTop: 8 },
  google: {
    minHeight: 40,
    backgroundColor: "#131314",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#8E918F",
    paddingVertical: 8,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  googleG: { width: 20, height: 20 },
  googleText: { color: "#E3E3E3", fontWeight: "500", fontSize: 14 },
  apple: { height: 40, alignSelf: "stretch" },
  kindGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  kindGridRtl: { flexDirection: "row-reverse", flexWrap: "wrap" },
  kindCard: {
    flexGrow: 1,
    flexBasis: "40%",
    minWidth: 0,
    minHeight: 120,
    backgroundColor: "rgba(20, 23, 42, 0.82)",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "rgba(205, 210, 255, 0.16)",
    alignItems: "center",
    justifyContent: "flex-start",
    padding: 16,
  },
  kindIcon: {
    width: 54,
    height: 54,
    borderRadius: 18,
    backgroundColor: "rgba(135, 143, 255, 0.16)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  kindTitle: { color: "#f3f7f5", fontWeight: "900", fontSize: 17, lineHeight: 21, textAlign: "center" },
});
