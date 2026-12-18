import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type LayoutChangeEvent, type ScrollViewInstance, type TextInputInstance } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as AppleAuthentication from "expo-apple-authentication";
import { Image } from "expo-image";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { StatusBar } from "expo-status-bar";
import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { appleNonce, endHostSession, hostSession, isWeb, redeemHostCode, signInUrl, signInWithApple, signInWithPassword } from "@/game/api";
import { useGameSession } from "@/game/GameSession";
import { loadHost, saveHost, type Host } from "@/game/hostStore";
import { nameProblem, playerName } from "@/game/name";
import { saveName, useSavedName } from "@/game/nameStore";
import { updateMode } from "@/game/remoteConfig";
import { UpdateNotice, useRemoteConfig } from "@/game/UpdateNotice";
import { useKeyboardInset } from "@/game/useKeyboardInset";
import { gameList, games, type GameKind } from "@/games/registry";
import { isRtl, LOCALES, LOCALE_LABEL, locale, setLocale, subscribeLocale, t } from "@/i18n";
import { BottomSheet } from "@/ui/BottomSheet";
import { ConfirmDialog } from "@/ui/ConfirmDialog";
import { PasswordSignIn } from "@/ui/PasswordSignIn";
import { errorCode, errorText } from "@/game/errors";
import * as Application from "expo-application";
import * as Updates from "expo-updates";

WebBrowser.maybeCompleteAuthSession();

/** A browser is for guests: it can join a table from a link or code, but not sign in or open one. */
export default function HomeScreen() {
  if (isWeb) return <Redirect href="/join" />;
  return <AppHome />;
}

function AppHome() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const session = useGameSession();
  const keyboard = useKeyboardInset();
  const scroll = useRef<ScrollViewInstance>(null);

  /** Where the open form sits in its panel, and each of its fields in the form: the keyboard must never cover the one in use. */
  const formTop = useRef(0);
  const fieldTops = useRef(new Map<string, number>());
  const focusedField = useRef<string | null>(null);
  /** With the keyboard up, the panel scrolls to the field being typed in (a game's own fields: to the end, as they come last). */
  const revealField = useCallback(() => {
    const top = focusedField.current == null ? undefined : fieldTops.current.get(focusedField.current);
    if (top == null) scroll.current?.scrollToEnd({ animated: true });
    else scroll.current?.scrollTo({ y: Math.max(0, formTop.current + top - 30), animated: true });
  }, []);
  useEffect(() => {
    if (keyboard > 0) revealField();
  }, [keyboard, revealField]);
  /** A form's text field: where it is, and that it is the one in use (scrolled to, if the keyboard is already up). */
  function fieldLaidOut(key: string, event: LayoutChangeEvent) {
    fieldTops.current.set(key, event.nativeEvent.layout.y);
  }
  function fieldFocused(key: string) {
    focusedField.current = key;
    if (keyboard > 0) revealField();
  }
  function fieldBlurred(key: string) {
    if (focusedField.current === key) focusedField.current = null;
  }
  /** The panel shrinks once the keyboard is up: scroll again then, or the field slides out of sight. */
  const panelResized = () => {
    if (keyboard > 0) revealField();
  };
  const formLaidOut = (event: LayoutChangeEvent) => {
    formTop.current = event.nativeEvent.layout.y;
  };
  const seated = session.credentials != null;

  const align = isRtl() ? "right" : "left";
  /** What was typed in the create form's name field. Untouched, it starts with the sign-in's first name. */
  const [typedName, setName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [nameMissing, setNameMissing] = useState(false);
  const [host, setHost] = useState<Host | null>(null);
  const [creating, setCreating] = useState(false);
  const [joining, setJoining] = useState(false);
  const [kind, setKind] = useState<GameKind | null>(null);
  /** What the chosen game's opening form reports. Null while it is not valid. */
  const [settings, setSettings] = useState<object | null>(null);
  const config = useRemoteConfig();
  const mode = updateMode();
  const [joinGame, setJoinGame] = useState("");
  const [joinPassword, setJoinPassword] = useState("");
  const [joinName, setJoinName] = useState("");
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joinBusy, setJoinBusy] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  /** Which card the settings sheet shows in place of its list, if any. */
  const [settingsPage, setSettingsPage] = useState<"language" | "about" | "table" | "name" | null>(null);
  /** Shows "Saved" on Table settings, right after the name editor saved a new name. */
  const [nameSaved, setNameSaved] = useState(false);
  const saved = useSavedName();
  /** The first name the sign-in gave, offered the first time a name is asked. */
  const accountName = playerName(host?.name?.trim().split(/\s+/)[0] ?? "");
  const name = typedName ?? accountName ?? "";
  const seatedAs = session.state?.players.find((player) => player.id === session.credentials?.playerId)?.name;
  const [confirmLeave, setConfirmLeave] = useState(false);
  const currentLocale = useSyncExternalStore(subscribeLocale, locale, locale);
  const nameInput = useRef<TextInputInstance>(null);


  function normalizeCode(code: string) {
    const trimmed = code.trim();
    return trimmed.includes("-") ? trimmed : trimmed.toUpperCase();
  }

  // Sign-in only starts from "create table", so coming back from it (see auth.tsx) opens that
  // form again once the signed-in host has loaded.
  const { create: createParam } = useLocalSearchParams<{ create?: string }>();
  const refreshHost = useCallback(() => {
    const reopenCreate = createParam === "1";
    if (reopenCreate) router.setParams({ create: undefined });
    void (async () => {
      const saved = await loadHost();
      if (!saved) {
        setHost(null);
        return;
      }
      const alive = await hostSession(saved.token);
      if (alive === false) {
        setHost(null);
        setKind(null);
        await saveHost(null);
        return;
      }
      const next = alive?.name && alive.name !== saved.name ? { ...saved, name: alive.name } : saved;
      if (next !== saved) await saveHost(next);
      setHost(next);
      if (reopenCreate) {
        setJoining(false);
        setCreating(true);
      }
    })();
  }, [createParam, router]);
  useFocusEffect(refreshHost);

  async function signIn() {
    setError(null);
    const back = Linking.createURL("auth");
    // The server sends the sign-in code only to the app's own link. Expo Go's link is its own (exp://),
    // so a sign-in there could never come back. Only a developer can be here, so the message is English only.
    if (!back.startsWith("shulchan://")) {
      setError("Google sign-in does not work in Expo Go. Use the LOOCHKA app, or join a table.");
      return;
    }
    setBusy(true);
    try {
      const result = await WebBrowser.openAuthSessionAsync(await signInUrl(back), back);
      if (result.type !== "success") return;
      const url = new URL(result.url);
      const code = url.searchParams.get("code");
      if (!code) throw new Error(t("serverUnreachable"));
      const next = await redeemHostCode(code).catch(async (cause: unknown) => {
        const saved = await loadHost();
        if (saved) return saved;
        throw cause;
      });
      setHost(next);
      await saveHost(next);
    } catch (cause) {
      setError(errorText(cause));
    } finally {
      setBusy(false);
    }
  }

  async function signInApple() {
    setError(null);
    setBusy(true);
    try {
      const nonce = await appleNonce();
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
        nonce: nonce.hashed,
      });
      if (!credential.identityToken) throw new Error(t("serverUnreachable"));
      const given = [credential.fullName?.givenName, credential.fullName?.familyName].filter(Boolean).join(" ");
      const next = await signInWithApple(credential.identityToken, nonce.value, given || undefined, credential.authorizationCode ?? undefined);
      setHost(next);
      await saveHost(next);
    } catch (cause) {
      if (cause && typeof cause === "object" && "code" in cause && cause.code === "ERR_REQUEST_CANCELED") return;
      setError(errorText(cause));
    } finally {
      setBusy(false);
    }
  }

  async function signInPassword(username: string, password: string) {
    setError(null);
    setBusy(true);
    try {
      const next = await signInWithPassword(username, password);
      setHost(next);
      await saveHost(next);
    } catch (cause) {
      setError(errorText(cause));
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    if (host) void endHostSession(host.token);
    setHost(null);
    setCreating(false);
    setKind(null);
    setError(null);
    await saveHost(null);
  }

  const closeSettings = useCallback(() => {
    setNameSaved(false);
    setSettingsPage(null);
    setSettingsOpen(false);
  }, []);

  /** "Change" on a table form: straight to the name editor, whose back arrow leads to Table settings. */
  function openNameEditor() {
    setNameSaved(false);
    setSettingsPage("name");
    setSettingsOpen(true);
  }

  /** Settings stays open under the page, so going back lands on it again. */
  function openSettingsPage(path: "/profile" | "/support" | "/legal") {
    router.push(path);
  }

  function leaveTable() {
    setConfirmLeave(false);
    setCreating(false);
    setJoining(false);
    setKind(null);
    void session.leave();
  }

  function openCreate() {
    setJoining(false);
    setCreating((open) => {
      if (open) setKind(null);
      return !open;
    });
  }

  async function sit() {
    if (updateMode() === "force") return;
    const seatedName = saved.name ?? playerName(joinName);
    if (!seatedName || joinGame.trim().length === 0 || joinPassword.trim().length === 0) {
      setJoinError(nameProblem(joinName) === "blocked" ? t("nameRejected") : t("nameLength"));
      return;
    }
    setJoinError(null);
    setJoinBusy(true);
    try {
      await session.join(seatedName, normalizeCode(joinGame), joinPassword.trim());
      if (!saved.name) await saveName(seatedName);
      router.push("/table");
    } catch (cause) {
      setJoinError(errorText(cause));
    } finally {
      setJoinBusy(false);
    }
  }

  async function create(nextKind: GameKind) {
    if (updateMode() === "force") return;
    const seatedName = saved.name ?? playerName(name);
    if (!seatedName) {
      setNameMissing(true);
      setError(nameProblem(name) === "blocked" ? t("nameRejected") : t("nameLength"));
      scroll.current?.scrollTo({ y: 0, animated: true });
      nameInput.current?.focus();
      return;
    }
    setNameMissing(false);
    setError(null);
    setBusy(true);
    try {
      if (!host || !settings) return;
      await session.createAndSit(seatedName, host.token, nextKind, settings);
      if (!saved.name) await saveName(seatedName);
      router.push({ pathname: "/table", params: { kind: nextKind } });
    } catch (cause) {
      if (errorCode(cause) === "sign-in-needed") {
        setHost(null);
        setKind(null);
        setError(null);
        await saveHost(null);
        return;
      }
      setError(errorText(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.screen}>
      <View pointerEvents="none" style={styles.backdrop}>
        <View style={styles.glowTop} />
        <View style={styles.glowSide} />
        <View style={styles.dotField}>
          {Array.from({ length: 12 }, (_, index) => <View key={index} style={styles.dot} />)}
        </View>
      </View>
      <StatusBar style="light" />
      {/* The header stays put. Only the buttons and the forms they open scroll, under it. */}
      <View style={[styles.header, { paddingTop: insets.top + 22 }]}>
      <View style={styles.hero}>
        <Pressable
          style={({ pressed }) => [styles.settingsButton, pressed && styles.buttonPressed]}
          onPress={() => setSettingsOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={t("settings")}
          hitSlop={8}
        >
          <Ionicons name="settings-outline" size={21} color="#c8ceff" />
        </Pressable>
        <View style={styles.brandRow}>
          <View style={styles.brandIcon}>
            <Ionicons name="game-controller" size={20} color="#171b35" />
          </View>
          <Text style={styles.mark}>LOOCHKA</Text>
        </View>
        <Text style={styles.tag}>{t("tagline")}</Text>
        {config.announcement ? <Text style={styles.announcement}>{config.announcement}</Text> : null}
        {/* While typing, the picture steps aside so the form keeps its room. */}
        {keyboard > 0 ? null : <View style={styles.heroArt}>
          <View style={styles.heroHalo} />
          <View style={[styles.gameTile, styles.gameTileLeft]}>
            <Ionicons name="dice" size={31} color="#f3a66f" />
          </View>
          <View style={styles.tableTop}>
            <View style={styles.tableInner}>
              <Ionicons name="diamond" size={28} color="#f3a66f" />
              <View style={styles.cardStack}>
                <View style={[styles.miniCard, styles.miniCardBack]} />
                <View style={styles.miniCard}>
                  <Ionicons name="heart" size={14} color="#ef6461" />
                </View>
              </View>
            </View>
          </View>
          <View style={[styles.gameTile, styles.gameTileRight]}>
            <Ionicons name="people" size={29} color="#f3a66f" />
          </View>
        </View>}
      </View>
      {host && !(keyboard > 0 && (creating || joining)) ? (
        <View style={styles.helloRow}>
          <Text style={styles.hello}>{t("hello", { name: host.name?.trim() || host.email.split("@")[0] || host.email })}</Text>
          <Pressable onPress={logout} hitSlop={8}>
            <Text style={styles.logout}>{t("logout")}</Text>
          </Pressable>
        </View>
      ) : null}
      {mode === "ok" ? null : <UpdateNotice mode={mode} />}
      </View>
      {/* The buttons stay put too. Only the panel a button opens scrolls, between it and what comes after. */}
      <View style={[styles.body, { paddingBottom: insets.bottom + 28 + keyboard }]}>
      {mode === "force" ? null : seated ? (
        <Pressable
          style={({ pressed }) => [styles.return, pressed && styles.buttonPressed]}
          onPress={() => router.push("/table")}
          accessibilityRole="button"
        >
          <View style={styles.returnIcon}>
            <Ionicons name="play" size={24} color="#2a130a" />
          </View>
          <View style={styles.returnCopy}>
            <Text style={styles.returnTitle}>{t("atTable")}</Text>
            <Text style={styles.returnText}>{t("backToSeat")}</Text>
          </View>
          <Ionicons name={isRtl() ? "arrow-back" : "arrow-forward"} size={22} color="#2a130a" />
        </Pressable>
      ) : null}
      {mode === "force" ? null : seated ? (
        <Pressable
          style={({ pressed }) => [
            styles.joinCode,
            styles.leaveAction,
            isRtl() && styles.joinCodeRtl,
            styles.createButton,
            pressed && styles.buttonPressed,
          ]}
          onPress={() => setConfirmLeave(true)}
          accessibilityRole="button"
        >
          <View style={[styles.actionIcon, styles.leaveActionIcon]}>
            <Ionicons name="exit-outline" size={20} color="#f87171" />
          </View>
          <Text style={[styles.joinCodeText, styles.leaveActionText]}>{t("leaveTable")}</Text>
        </Pressable>
      ) : joining && keyboard > 0 ? null : (
      <Pressable
        style={({ pressed }) => [
          styles.joinCode,
          styles.primaryAction,
          isRtl() && styles.joinCodeRtl,
          styles.createButton,
          pressed && styles.buttonPressed,
          busy && styles.actionDisabled,
        ]}
        disabled={busy}
        onPress={openCreate}
        accessibilityRole="button"
      >
        <View style={[styles.actionIcon, styles.primaryActionIcon]}>
          <Ionicons name="add" size={20} color="#2a130a" />
        </View>
        <Text style={[styles.joinCodeText, styles.primaryActionText]}>{t("createTable")}</Text>
        <Ionicons
          name={isRtl() ? "arrow-back" : "arrow-forward"}
          size={20}
          color="#2a130a"
          style={styles.actionArrow}
        />
      </Pressable>
      )}
      {mode !== "force" && !seated && creating ? (
        <ScrollView
          ref={scroll}
          onLayout={panelResized}
          style={styles.panel}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
          overScrollMode="never"
        >
      {!host ? (
        <View style={styles.signIn}>
          <Text style={[styles.signInHint, { textAlign: align }]}>{t("signInToCreate")}</Text>
          <View style={styles.signInChoices}>
            <Pressable
              style={[styles.google, isRtl() && styles.googleRtl, busy && styles.googleBusy]}
              disabled={busy}
              onPress={signIn}
              accessibilityRole="button"
            >
              <Image source={require("../../assets/images/google-g.png")} style={styles.googleG} contentFit="contain" />
              <Text style={styles.googleText}>{t("signInGoogle")}</Text>
            </Pressable>
            {Platform.OS === "ios" ? (
              <Pressable
                style={[styles.apple, isRtl() && styles.googleRtl, busy && styles.googleBusy]}
                disabled={busy}
                onPress={signInApple}
                accessibilityRole="button"
              >
                <Ionicons name="logo-apple" size={18} color="#fff" />
                <Text style={styles.appleText}>{t("signInApple")}</Text>
              </Pressable>
            ) : null}
          </View>
          <PasswordSignIn busy={busy} onSubmit={signInPassword} />
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>
      ) : null}
      {host && kind == null ? (
        <View style={[styles.kindGrid, isRtl() && styles.kindGridRtl]}>
          {gameList().map(([gameKind, game]) => (
            <Pressable key={gameKind} style={styles.kindCard} onPress={() => setKind(gameKind)}>
              <View style={styles.kindIcon}>
                <Ionicons name={game.lobby.icon} size={game.lobby.iconSize} color="#f3a66f" />
              </View>
              <Text style={styles.kindTitle} numberOfLines={2}>{t(game.lobby.title)}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {host && kind != null ? (
        <View style={[styles.felt, seated && styles.feltOff]} onLayout={formLaidOut}>
          {!saved.loaded ? null : saved.name ? <PlayingAs name={saved.name} onChange={openNameEditor} /> : <>
          <Text style={[styles.label, { textAlign: align }]}>{t("yourName")}</Text>
          <TextInput
            ref={nameInput}
            onLayout={(event) => fieldLaidOut("name", event)}
            onFocus={() => fieldFocused("name")}
            onBlur={() => fieldBlurred("name")}
            style={[styles.input, { textAlign: align }, nameMissing && styles.inputMissing]}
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
          <Text style={[styles.nameHint, { textAlign: align }]}>
            {accountName && name.trim() === accountName ? t("nameFromAccount") : t("nameRemembered")}
          </Text>
          </>}
          {(() => {
            const { OpenOptions } = games[kind];
            return <OpenOptions key={kind} onChange={setSettings} />;
          })()}
          <Pressable
            style={[styles.deal, (busy || seated || settings == null) && styles.dealBusy]}
            disabled={busy || seated || settings == null}
            onPress={() => void create(kind)}
          >
            <Text style={styles.dealText}>{busy ? t("shuffling") : t("dealMeIn")}</Text>
          </Pressable>
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>
      ) : null}
        </ScrollView>
      ) : null}
      {mode !== "force" && !seated && error && !creating ? <Text style={styles.error}>{error}</Text> : null}
      {mode === "force" || seated || (creating && keyboard > 0) ? null : (
        <Pressable
          style={({ pressed }) => [
            styles.joinCode,
            styles.secondaryAction,
            isRtl() && styles.joinCodeRtl,
            pressed && styles.buttonPressed,
          ]}
          onPress={() => {
            setCreating(false);
            setKind(null);
            setJoining((open) => !open);
          }}
          accessibilityRole="button"
        >
          <View style={styles.actionIcon}>
            <Ionicons name="enter-outline" size={20} color="#a8b2ff" />
          </View>
          <Text style={styles.joinCodeText}>{t("joinWithId")}</Text>
          <Ionicons
            name={isRtl() ? "arrow-back" : "arrow-forward"}
            size={20}
            color="#a8b2ff"
            style={styles.actionArrow}
          />
        </Pressable>
      )}
      {mode !== "force" && joining && !seated ? (
        <ScrollView
          ref={scroll}
          onLayout={panelResized}
          style={styles.panel}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
          overScrollMode="never"
        >
        <View style={styles.felt} onLayout={formLaidOut}>
          <Text style={[styles.label, { textAlign: align }]}>{t("tableId")}</Text>
          <TextInput
            style={[styles.input, styles.code]}
            value={joinGame}
            onChangeText={setJoinGame}
            onLayout={(event) => fieldLaidOut("joinGame", event)}
            onFocus={() => fieldFocused("joinGame")}
            onBlur={() => fieldBlurred("joinGame")}
            autoCapitalize="characters"
            autoCorrect={false}
            placeholder="K7P2QX"
            placeholderTextColor="#73758b"
          />
          <Text style={[styles.label, { textAlign: align }]}>{t("password")}</Text>
          <TextInput
            style={[styles.input, styles.code]}
            value={joinPassword}
            onChangeText={setJoinPassword}
            onLayout={(event) => fieldLaidOut("joinPassword", event)}
            onFocus={() => fieldFocused("joinPassword")}
            onBlur={() => fieldBlurred("joinPassword")}
            keyboardType="number-pad"
            placeholder="123456"
            placeholderTextColor="#73758b"
          />
          {!saved.loaded ? null : saved.name ? <PlayingAs name={saved.name} onChange={openNameEditor} /> : <>
          <Text style={[styles.label, { textAlign: align }]}>{t("yourName")}</Text>
          <TextInput
            style={[styles.input, { textAlign: align }]}
            value={joinName}
            onChangeText={setJoinName}
            onLayout={(event) => fieldLaidOut("joinName", event)}
            onFocus={() => fieldFocused("joinName")}
            onBlur={() => fieldBlurred("joinName")}
            autoCapitalize="words"
            placeholder={t("enterYourName")}
            placeholderTextColor="#73758b"
            maxLength={24}
          />
          <Text style={[styles.nameHint, { textAlign: align }]}>{t("nameRemembered")}</Text>
          </>}
          <Pressable
            style={[styles.deal, joinBusy && styles.dealBusy]}
            disabled={joinBusy}
            onPress={() => void sit()}
          >
            <Text style={styles.dealText}>{joinBusy ? t("sittingDown") : t("sitDown")}</Text>
          </Pressable>
          {joinError ? <Text style={styles.error}>{joinError}</Text> : null}
        </View>
        </ScrollView>
      ) : null}
      </View>
      <ConfirmDialog
        visible={confirmLeave}
        title={t("leaveTable")}
        message={t("leaveTableSure")}
        dismissLabel={t("cancel")}
        onDismiss={() => setConfirmLeave(false)}
        confirmLabel={t("leaveTableYes")}
        confirmTone="danger"
        onConfirm={leaveTable}
      />
      <BottomSheet
        visible={settingsOpen}
        onClose={closeSettings}
        style={[styles.settingsSheet, { paddingBottom: Math.max(insets.bottom, 18) + (settingsPage === "name" ? keyboard : 0) }]}
      >
        <View style={[styles.settingsHeader, isRtl() && styles.settingsHeaderRtl]}>
          <View style={styles.settingsTitleRow}>
            {settingsPage ? (
              <Pressable
                style={({ pressed }) => [styles.settingsClose, pressed && styles.buttonPressed]}
                onPress={() => {
                  setNameSaved(false);
                  setSettingsPage(settingsPage === "name" ? "table" : null);
                }}
                accessibilityRole="button"
                accessibilityLabel={t("cancel")}
                hitSlop={8}
              >
                <Ionicons name={isRtl() ? "chevron-forward" : "chevron-back"} size={22} color="#c7c9d9" />
              </Pressable>
            ) : (
              <View style={styles.settingsTitleIcon}>
                <Ionicons name="settings-outline" size={20} color="#c8ceff" />
              </View>
            )}
            <Text style={styles.settingsTitle} numberOfLines={1}>
              {settingsPage === "language" ? t("language")
                : settingsPage === "about" ? t("about")
                : settingsPage === "table" ? t("tableSettings")
                : settingsPage === "name" ? t("nameAtTable")
                : t("settings")}
            </Text>
          </View>
          <Pressable
            style={({ pressed }) => [styles.settingsClose, pressed && styles.buttonPressed]}
            onPress={closeSettings}
            accessibilityRole="button"
            accessibilityLabel={t("cancel")}
            hitSlop={8}
          >
            <Ionicons name="close" size={22} color="#c7c9d9" />
          </Pressable>
        </View>
        {settingsPage === "name" ? (
          <NameEditor
            saved={saved.name}
            seatedAs={seatedAs}
            align={align}
            onSaved={() => {
              setSettingsPage("table");
              setNameSaved(true);
            }}
          />
        ) : (
        <View style={styles.accountCard}>
          {settingsPage === "about" ? <AboutRows align={align} /> : null}
          {settingsPage === "table" ? (
            <Pressable
              style={({ pressed }) => [styles.settingsRow, isRtl() && styles.settingsRowRtl, pressed && styles.buttonPressed]}
              onPress={() => {
                setNameSaved(false);
                setSettingsPage("name");
              }}
              accessibilityRole="button"
            >
              <Ionicons name="id-card-outline" size={20} color="#a8b2ff" />
              <Text style={[styles.settingsRowText, { textAlign: align }]} numberOfLines={1}>{t("nameAtTable")}</Text>
              {nameSaved ? (
                <View style={[styles.savedMark, isRtl() && styles.settingsRowRtl]}>
                  <Ionicons name="checkmark" size={14} color="#7ee0a6" />
                  <Text style={styles.savedText}>{t("nameSaved")}</Text>
                </View>
              ) : null}
              <Text style={[styles.aboutValue, styles.nameValue, !saved.name && styles.valueMuted]} numberOfLines={1}>
                {saved.name ?? t("nameNotSet")}
              </Text>
              <Ionicons name={isRtl() ? "chevron-back" : "chevron-forward"} size={18} color="#8f91a3" />
            </Pressable>
          ) : null}
          {settingsPage === "language" ? LOCALES.map((code, index) => (
            <View key={code}>
              {index > 0 ? <View style={styles.accountDivider} /> : null}
              <Pressable
                style={({ pressed }) => [styles.settingsRow, isRtl() && styles.settingsRowRtl, pressed && styles.buttonPressed]}
                onPress={() => void setLocale(code)}
                accessibilityRole="button"
                accessibilityState={{ selected: code === currentLocale }}
              >
                <Text style={[styles.settingsRowText, { textAlign: align }]} numberOfLines={1}>{LOCALE_LABEL[code]}</Text>
                {code === currentLocale ? <Ionicons name="checkmark" size={18} color="#a8b2ff" /> : null}
              </Pressable>
            </View>
          )) : null}
          {settingsPage ? null : <>
          <Pressable
            style={({ pressed }) => [styles.settingsRow, isRtl() && styles.settingsRowRtl, pressed && styles.buttonPressed]}
            onPress={() => openSettingsPage("/profile")}
          >
            <Ionicons name="person-outline" size={20} color="#a8b2ff" />
            <Text style={[styles.settingsRowText, { textAlign: align }]} numberOfLines={1}>
              {host?.email ?? t("account")}
            </Text>
            <Ionicons name={isRtl() ? "chevron-back" : "chevron-forward"} size={18} color="#8f91a3" />
          </Pressable>
          <View style={styles.accountDivider} />
          <Pressable
            style={({ pressed }) => [styles.settingsRow, isRtl() && styles.settingsRowRtl, pressed && styles.buttonPressed]}
            onPress={() => setSettingsPage("table")}
          >
            <Ionicons name="options-outline" size={20} color="#a8b2ff" />
            <Text style={[styles.settingsRowText, { textAlign: align }]} numberOfLines={1}>{t("tableSettings")}</Text>
            <Ionicons name={isRtl() ? "chevron-back" : "chevron-forward"} size={18} color="#8f91a3" />
          </Pressable>
          <View style={styles.accountDivider} />
          <Pressable
            style={({ pressed }) => [styles.settingsRow, isRtl() && styles.settingsRowRtl, pressed && styles.buttonPressed]}
            onPress={() => openSettingsPage("/support")}
          >
            <Ionicons name="chatbubble-ellipses-outline" size={20} color="#a8b2ff" />
            <Text style={[styles.settingsRowText, { textAlign: align }]} numberOfLines={1}>{t("support")}</Text>
            <Ionicons name={isRtl() ? "chevron-back" : "chevron-forward"} size={18} color="#8f91a3" />
          </Pressable>
          <View style={styles.accountDivider} />
          <Pressable
            style={({ pressed }) => [styles.settingsRow, isRtl() && styles.settingsRowRtl, pressed && styles.buttonPressed]}
            onPress={() => openSettingsPage("/legal")}
          >
            <Ionicons name="document-text-outline" size={20} color="#a8b2ff" />
            <Text style={[styles.settingsRowText, { textAlign: align }]} numberOfLines={1}>{t("legal")}</Text>
            <Ionicons name={isRtl() ? "chevron-back" : "chevron-forward"} size={18} color="#8f91a3" />
          </Pressable>
          <View style={styles.accountDivider} />
          <Pressable
            style={({ pressed }) => [styles.settingsRow, isRtl() && styles.settingsRowRtl, pressed && styles.buttonPressed]}
            onPress={() => setSettingsPage("language")}
          >
            <Ionicons name="language-outline" size={20} color="#a8b2ff" />
            <Text style={[styles.settingsRowText, { textAlign: align }]} numberOfLines={1}>{t("language")}</Text>
            <Ionicons name={isRtl() ? "chevron-back" : "chevron-forward"} size={18} color="#8f91a3" />
          </Pressable>
          <View style={styles.accountDivider} />
          <Pressable
            style={({ pressed }) => [styles.settingsRow, isRtl() && styles.settingsRowRtl, pressed && styles.buttonPressed]}
            onPress={() => setSettingsPage("about")}
          >
            <Ionicons name="information-circle-outline" size={20} color="#a8b2ff" />
            <Text style={[styles.settingsRowText, { textAlign: align }]} numberOfLines={1}>{t("about")}</Text>
            <Ionicons name={isRtl() ? "chevron-back" : "chevron-forward"} size={18} color="#8f91a3" />
          </Pressable>
          </>}
        </View>
        )}
      </BottomSheet>
    </View>
  );
}

/** In a table form once a name is saved: who you sit down as, and the way to change it. */
function PlayingAs({ name, onChange }: { name: string; onChange: () => void }) {
  const [before, after = ""] = t("playingAs").split("{name}");
  return (
    <View style={[styles.playingAs, isRtl() && styles.settingsRowRtl]}>
      <View style={styles.playingAsBadge}>
        <Text style={styles.playingAsInitial}>{Array.from(name)[0]?.toUpperCase()}</Text>
      </View>
      <Text style={[styles.playingAsText, { textAlign: isRtl() ? "right" : "left" }]} numberOfLines={1}>
        {before}
        <Text style={styles.playingAsName}>{name}</Text>
        {after}
      </Text>
      <Pressable style={styles.playingAsChange} onPress={onChange} accessibilityRole="button" hitSlop={8}>
        <Text style={styles.playingAsChangeText}>{t("changeName")}</Text>
      </Pressable>
    </View>
  );
}

/**
 * Settings › Table settings › Name at the table. A new name is for the next table: a seat already taken
 * keeps the name it was taken with, and the note says so.
 */
function NameEditor({ saved, seatedAs, align, onSaved }: {
  saved: string | null;
  seatedAs: string | undefined;
  align: "left" | "right";
  onSaved: () => void;
}) {
  const [draft, setDraft] = useState(saved ?? "");
  const [problem, setProblem] = useState<string | null>(null);
  const unchanged = saved != null && draft.trim() === saved;

  async function save() {
    const issue = nameProblem(draft);
    if (issue) {
      setProblem(issue === "blocked" ? t("nameRejected") : t("nameLength"));
      return;
    }
    if (await saveName(draft)) onSaved();
  }

  return (
    <View style={styles.nameEditor}>
      <View style={styles.nameField}>
        <TextInput
          style={[styles.input, styles.nameInput, isRtl() && styles.nameInputRtl, { textAlign: align }, problem != null && styles.inputMissing]}
          value={draft}
          onChangeText={(value) => {
            setDraft(value);
            setProblem(null);
          }}
          autoFocus
          autoCapitalize="words"
          placeholder={t("enterYourName")}
          placeholderTextColor="#73758b"
          maxLength={24}
          accessibilityLabel={t("nameAtTable")}
          returnKeyType="done"
          onSubmitEditing={() => void save()}
        />
        {draft ? (
          <Pressable
            style={[styles.nameClear, isRtl() ? styles.nameClearRtl : null]}
            onPress={() => {
              setDraft("");
              setProblem(null);
            }}
            accessibilityRole="button"
            accessibilityLabel={t("clearName")}
          >
            <Ionicons name="close-circle" size={20} color="#8f91a3" />
          </Pressable>
        ) : null}
      </View>
      <Text style={[problem ? styles.nameProblem : styles.nameHint, { textAlign: align }]}>{problem ?? t("nameHint")}</Text>
      {seatedAs ? (
        <View style={[styles.nameNote, isRtl() && styles.settingsRowRtl]}>
          <Ionicons name="information-circle-outline" size={18} color="#a8b2ff" />
          <Text style={[styles.nameNoteText, { textAlign: align }]}>{t("nameNextTable", { name: seatedAs })}</Text>
        </View>
      ) : null}
      <Pressable
        style={[styles.deal, styles.nameSave, unchanged && styles.dealOff]}
        disabled={unchanged}
        onPress={() => void save()}
        accessibilityRole="button"
      >
        <Text style={styles.dealText}>{t("saveName")}</Text>
      </Pressable>
    </View>
  );
}

/**
 * What the About card lists: the app's version and build, and which over-the-air update it runs. Both are things
 * a tester is asked for, and they tell a store build apart from an update.
 */
function AboutRows({ align }: { align: "left" | "right" }) {
  const version = Application.nativeApplicationVersion ?? "?";
  const build = Application.nativeBuildVersion;
  const update = Updates.isEmbeddedLaunch || !Updates.updateId ? t("aboutBuiltIn") : Updates.updateId.slice(0, 8);
  const rows: [string, string][] = [
    [t("aboutVersion"), build ? `${version} (${build})` : version],
    [t("aboutUpdate"), update],
  ];
  if (!Updates.isEmbeddedLaunch && Updates.createdAt) rows.push([t("aboutUpdated"), Updates.createdAt.toLocaleDateString()]);
  return rows.map(([label, value], index) => (
    <View key={label}>
      {index > 0 ? <View style={styles.accountDivider} /> : null}
      <View style={[styles.settingsRow, isRtl() && styles.settingsRowRtl]}>
        <Text style={[styles.settingsRowText, { textAlign: align }]} numberOfLines={1}>{label}</Text>
        <Text style={styles.aboutValue} selectable>{value}</Text>
      </View>
    </View>
  ));
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#090b16" },
  header: { paddingHorizontal: 22 },
  body: { flex: 1, paddingHorizontal: 22 },
  /** As tall as what it holds, and shorter when the screen (or the keyboard) leaves less room. */
  panel: { flexGrow: 0, flexShrink: 1 },
  backdrop: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, overflow: "hidden" },
  glowTop: {
    position: "absolute",
    width: 370,
    height: 370,
    borderRadius: 185,
    top: -235,
    left: -85,
    backgroundColor: "#5c4dd8",
    opacity: 0.28,
  },
  glowSide: {
    position: "absolute",
    width: 280,
    height: 280,
    borderRadius: 140,
    top: 270,
    right: -210,
    backgroundColor: "#e47b4c",
    opacity: 0.14,
  },
  dotField: {
    position: "absolute",
    top: 95,
    right: 24,
    width: 54,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    opacity: 0.3,
  },
  dot: { width: 3, height: 3, borderRadius: 2, backgroundColor: "#a8b2ff" },
  hero: { alignItems: "center", marginBottom: 22 },
  settingsButton: {
    position: "absolute",
    right: 0,
    top: -2,
    zIndex: 4,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "rgba(20, 23, 42, 0.72)",
    borderWidth: 1,
    borderColor: "rgba(168, 178, 255, 0.24)",
    alignItems: "center",
    justifyContent: "center",
  },
  brandRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  brandIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: "#a8b2ff",
    alignItems: "center",
    justifyContent: "center",
    transform: [{ rotate: "-5deg" }],
    shadowColor: "#7c89ff",
    shadowOpacity: 0.32,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 5 },
    elevation: 6,
  },
  mark: { color: "#f7f7fc", fontSize: 31, fontWeight: "900", letterSpacing: 3.4, textAlign: "center" },
  tag: { color: "#a6a8b8", textAlign: "center", marginTop: 10, fontSize: 15, letterSpacing: 0.15 },
  announcement: {
    color: "#f6d36b",
    textAlign: "center",
    marginTop: 14,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: "700",
  },
  heroArt: { width: "100%", height: 118, marginTop: 16, alignItems: "center", justifyContent: "center" },
  heroHalo: {
    position: "absolute",
    width: 210,
    height: 88,
    borderRadius: 50,
    backgroundColor: "#6457d9",
    opacity: 0.2,
  },
  tableTop: {
    width: 176,
    height: 94,
    borderRadius: 48,
    padding: 5,
    backgroundColor: "#e6a66c",
    shadowColor: "#000",
    shadowOpacity: 0.42,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 9 },
    elevation: 9,
  },
  tableInner: {
    flex: 1,
    borderRadius: 43,
    borderWidth: 1,
    borderColor: "#8177d9",
    backgroundColor: "#24204b",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 18,
  },
  cardStack: { width: 38, height: 44 },
  miniCard: {
    position: "absolute",
    width: 30,
    height: 40,
    right: 0,
    bottom: 0,
    borderRadius: 6,
    backgroundColor: "#fff8dd",
    alignItems: "center",
    justifyContent: "center",
    transform: [{ rotate: "8deg" }],
  },
  miniCardBack: {
    right: 8,
    bottom: 3,
    backgroundColor: "#c74c4c",
    borderWidth: 2,
    borderColor: "#fff8dd",
    transform: [{ rotate: "-8deg" }],
  },
  gameTile: {
    position: "absolute",
    width: 58,
    height: 58,
    borderRadius: 20,
    backgroundColor: "rgba(28, 31, 58, 0.9)",
    borderWidth: 1,
    borderColor: "rgba(194, 199, 255, 0.22)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
    shadowColor: "#000",
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 5 },
    elevation: 8,
  },
  gameTileLeft: { left: 20, bottom: 3, transform: [{ rotate: "-9deg" }] },
  gameTileRight: { right: 20, top: 3, transform: [{ rotate: "9deg" }] },
  helloRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16, gap: 12 },
  hello: { color: "#f7f7f2", fontSize: 19, fontWeight: "800", flex: 1 },
  logout: { color: "#a8b2ff", fontWeight: "800", fontSize: 16 },
  return: {
    backgroundColor: "#f3a66f",
    borderRadius: 24,
    padding: 15,
    marginBottom: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    shadowColor: "#e8874e",
    shadowOpacity: 0.22,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 7 },
    elevation: 7,
  },
  returnIcon: {
    width: 45,
    height: 45,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.42)",
    alignItems: "center",
    justifyContent: "center",
  },
  returnCopy: { flex: 1 },
  returnTitle: { color: "#2a130a", fontWeight: "900", fontSize: 18 },
  returnText: { color: "#623922", marginTop: 3, fontSize: 14 },
  felt: {
    backgroundColor: "rgba(20, 23, 42, 0.82)",
    borderRadius: 28,
    borderWidth: 1,
    borderColor: "rgba(205, 210, 255, 0.16)",
    padding: 18,
    gap: 8,
    marginTop: 12,
    shadowColor: "#000",
    shadowOpacity: 0.26,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 7 },
    elevation: 6,
  },
  feltOff: { opacity: 0.45 },
  label: { color: "#c8ceff", fontWeight: "800", letterSpacing: 0.6, marginTop: 6 },
  input: {
    backgroundColor: "rgba(8, 10, 23, 0.78)",
    color: "white",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(198, 203, 255, 0.2)",
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },
  inputMissing: { borderColor: "#f87171", borderWidth: 2 },
  deal: {
    marginTop: 12,
    backgroundColor: "#f3a66f",
    borderRadius: 24,
    paddingVertical: 15,
    alignItems: "center",
    shadowColor: "#e8874e",
    shadowOpacity: 0.2,
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 5 },
    elevation: 5,
  },
  dealBusy: { opacity: 0.7 },
  dealText: { color: "#2a130a", fontWeight: "900", fontSize: 18, letterSpacing: 0.4 },
  signIn: {
    backgroundColor: "rgba(20, 23, 42, 0.82)",
    borderRadius: 28,
    borderWidth: 1,
    borderColor: "rgba(205, 210, 255, 0.16)",
    padding: 18,
    gap: 8,
    marginTop: 12,
  },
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
  googleRtl: { flexDirection: "row-reverse" },
  googleBusy: { opacity: 0.7 },
  googleG: { width: 20, height: 20 },
  googleText: { color: "#E3E3E3", fontWeight: "500", fontSize: 14 },
  apple: {
    minHeight: 40,
    backgroundColor: "#000",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#fff",
    paddingVertical: 8,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  appleText: { color: "#fff", fontWeight: "500", fontSize: 14 },
  signInHint: { color: "#E3E3E3", fontSize: 15, marginBottom: 4 },
  error: { color: "#fecaca", marginTop: 8 },
  createButton: { marginTop: 0 },
  actionDisabled: { opacity: 0.42 },
  kindGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 12 },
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
  joinCode: {
    marginTop: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start",
    gap: 8,
    minHeight: 58,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(205, 210, 255, 0.18)",
    backgroundColor: "rgba(20, 23, 42, 0.76)",
    paddingVertical: 12,
    paddingHorizontal: 18,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 5 },
    elevation: 5,
  },
  joinCodeRtl: { flexDirection: "row-reverse" },
  primaryAction: {
    backgroundColor: "#f3a66f",
    borderColor: "#ffc094",
    shadowColor: "#e8874e",
    shadowOpacity: 0.24,
  },
  secondaryAction: { backgroundColor: "rgba(20, 23, 42, 0.72)" },
  leaveAction: { backgroundColor: "rgba(20, 23, 42, 0.72)", borderColor: "rgba(248, 113, 113, 0.34)" },
  leaveActionIcon: { backgroundColor: "rgba(248, 113, 113, 0.12)" },
  leaveActionText: { color: "#ffb4ad" },
  buttonPressed: { opacity: 0.84, transform: [{ scale: 0.985 }] },
  actionIcon: {
    width: 32,
    height: 32,
    borderRadius: 11,
    backgroundColor: "rgba(168, 178, 255, 0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  primaryActionIcon: { backgroundColor: "rgba(72, 32, 14, 0.1)" },
  joinCodeText: { color: "#f3f7f5", fontWeight: "900", fontSize: 17, letterSpacing: 0.2 },
  primaryActionText: { color: "#2a130a" },
  actionArrow: { marginStart: "auto" },
  code: { textAlign: "center", letterSpacing: 4, fontSize: 20, fontWeight: "800" },
  settingsSheet: {
    backgroundColor: "#14172a",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: "rgba(205, 210, 255, 0.18)",
    paddingTop: 18,
    paddingHorizontal: 20,
    gap: 16,
    shadowColor: "#000",
    shadowOpacity: 0.42,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: -10 },
    elevation: 20,
  },
  settingsHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  settingsHeaderRtl: { flexDirection: "row-reverse" },
  settingsTitleRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  settingsTitleIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: "rgba(168, 178, 255, 0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  settingsTitle: { color: "#f7f7fc", fontSize: 22, fontWeight: "900" },
  settingsClose: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    alignItems: "center",
    justifyContent: "center",
  },
  accountCard: {
    borderRadius: 20,
    backgroundColor: "rgba(9, 11, 22, 0.72)",
    borderWidth: 1,
    borderColor: "rgba(205, 210, 255, 0.14)",
    overflow: "hidden",
  },
  settingsRow: {
    minHeight: 52,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  settingsRowRtl: { flexDirection: "row-reverse" },
  settingsRowText: { flex: 1, color: "#f7f7fc", fontSize: 16, fontWeight: "700" },
  accountDivider: { height: 1, backgroundColor: "rgba(205, 210, 255, 0.1)" },
  aboutValue: { color: "#a8b2ff", fontSize: 15, fontWeight: "700", fontVariant: ["tabular-nums"] },
  nameValue: { maxWidth: 140 },
  valueMuted: { color: "#8f91a3" },
  savedMark: { flexDirection: "row", alignItems: "center", gap: 4 },
  savedText: { color: "#7ee0a6", fontSize: 13, fontWeight: "700" },
  nameHint: { color: "#a6a8b8", fontSize: 13, lineHeight: 18 },
  nameProblem: { color: "#fecaca", fontSize: 13, lineHeight: 18 },
  nameEditor: { gap: 8 },
  nameField: { justifyContent: "center" },
  nameInput: { paddingRight: 44 },
  nameInputRtl: { paddingRight: 14, paddingLeft: 44 },
  nameClear: { position: "absolute", right: 2, width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  nameClearRtl: { right: undefined, left: 2 },
  nameNote: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 16,
    backgroundColor: "rgba(168, 178, 255, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(168, 178, 255, 0.28)",
  },
  nameNoteText: { flex: 1, color: "#d9dcf2", fontSize: 14, lineHeight: 20 },
  nameSave: { marginTop: 4 },
  dealOff: { opacity: 0.45 },
  playingAs: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 2,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: "rgba(8, 10, 23, 0.6)",
    borderWidth: 1,
    borderColor: "rgba(198, 203, 255, 0.14)",
  },
  playingAsBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(168, 178, 255, 0.16)",
    alignItems: "center",
    justifyContent: "center",
  },
  playingAsInitial: { color: "#c8ceff", fontWeight: "900", fontSize: 16 },
  playingAsText: { flex: 1, color: "#a6a8b8", fontSize: 15 },
  playingAsName: { color: "#f7f7fc", fontWeight: "800" },
  playingAsChange: { minHeight: 44, justifyContent: "center", paddingHorizontal: 4 },
  playingAsChangeText: { color: "#a8b2ff", fontWeight: "800", fontSize: 15 },
});
