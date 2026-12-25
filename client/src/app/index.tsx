import { useCallback, useState, useSyncExternalStore } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { StatusBar } from "expo-status-bar";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { isWeb } from "@/game/api";
import { useGameSession } from "@/game/GameSession";
import { useSavedName } from "@/game/nameStore";
import { appVersion, updateMode } from "@/game/remoteConfig";
import { UpdateNotice, useRemoteConfig } from "@/game/UpdateNotice";
import { useHost } from "@/game/useHost";
import { useKeyboardInset } from "@/game/useKeyboardInset";
import { isRtl, LOCALES, LOCALE_LABEL, locale, setLocale, subscribeLocale, t } from "@/i18n";
import { openCreateTable, useCanHost } from "@/pwa/install";
import { BottomSheet } from "@/ui/BottomSheet";
import { ConfirmDialog } from "@/ui/ConfirmDialog";
import { NameEditor } from "@/ui/NameEditor";
import * as Application from "expo-application";
import * as Updates from "expo-updates";

/**
 * The same home in the phone app, the installed web app and a browser tab. A tab that can't sign in (useCanHost) shows
 * no account, and "Create a new table" there leads to installing LOOCHKA.
 */
export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const session = useGameSession();
  const keyboard = useKeyboardInset();
  const seated = session.credentials != null;
  const align = isRtl() ? "right" : "left";
  const { host: signedIn, signOut } = useHost();
  // On Android a browser tab can read the installed app's sign-in. It still shows a guest's home.
  const canHost = useCanHost();
  const host = canHost ? signedIn : null;
  const config = useRemoteConfig();
  const mode = updateMode();
  const [settingsOpen, setSettingsOpen] = useState(false);
  /** Which card the settings sheet shows in place of its list, if any. */
  const [settingsPage, setSettingsPage] = useState<"language" | "about" | "table" | "name" | null>(null);
  /** Shows "Saved" on Table settings, right after the name editor saved a new name. */
  const [nameSaved, setNameSaved] = useState(false);
  const saved = useSavedName();
  const seatedAs = session.state?.players.find((player) => player.id === session.credentials?.playerId)?.name;
  const [confirmLeave, setConfirmLeave] = useState(false);
  const currentLocale = useSyncExternalStore(subscribeLocale, locale, locale);

  const closeSettings = useCallback(() => {
    setNameSaved(false);
    setSettingsPage(null);
    setSettingsOpen(false);
  }, []);

  /** Settings stays open under the page, so going back lands on it again. */
  function openSettingsPage(path: "/profile" | "/support" | "/legal") {
    router.push(path);
  }

  function leaveTable() {
    setConfirmLeave(false);
    void session.leave();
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
        <View style={styles.heroArt}>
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
        </View>
      </View>
      {host ? (
        <View style={styles.helloRow}>
          <Text style={styles.hello}>{t("hello", { name: host.name?.trim() || host.email.split("@")[0] || host.email })}</Text>
          <Pressable onPress={() => void signOut()} hitSlop={8}>
            <Text style={styles.logout}>{t("logout")}</Text>
          </Pressable>
        </View>
      ) : null}
      {mode === "ok" ? null : <UpdateNotice mode={mode} />}
      </View>
      {/* Creating and joining each have a page of their own, which slides in like the Settings pages. */}
      <View style={[styles.body, { paddingBottom: insets.bottom + 28 }]}>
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
      ) : (
      <Pressable
        style={({ pressed }) => [
          styles.joinCode,
          styles.primaryAction,
          isRtl() && styles.joinCodeRtl,
          styles.createButton,
          pressed && styles.buttonPressed,
        ]}
        onPress={openCreateTable}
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
      {mode === "force" || seated ? null : (
        <Pressable
          style={({ pressed }) => [
            styles.joinCode,
            styles.secondaryAction,
            isRtl() && styles.joinCodeRtl,
            pressed && styles.buttonPressed,
          ]}
          onPress={() => router.push("/join-table")}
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
          {canHost ? <>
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
          </> : null}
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

/**
 * What the About card lists: the app's version and build, and which over-the-air update it runs. Both are things
 * a tester is asked for, and they tell a store build apart from an update.
 */
function AboutRows({ align }: { align: "left" | "right" }) {
  const version = Application.nativeApplicationVersion ?? (appVersion() || "?");
  const build = Application.nativeBuildVersion;
  const update = Updates.isEmbeddedLaunch || !Updates.updateId ? t("aboutBuiltIn") : Updates.updateId.slice(0, 8);
  const rows: [string, string][] = [
    [t("aboutVersion"), build ? `${version} (${build})` : version],
  ];
  // The web app always runs what the server has now, so it has no update to name.
  if (!isWeb) rows.push([t("aboutUpdate"), update]);
  if (!isWeb && !Updates.isEmbeddedLaunch && Updates.createdAt) rows.push([t("aboutUpdated"), Updates.createdAt.toLocaleDateString()]);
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
  // On a computer the page stays a phone-sized column in the middle.
  header: { width: "100%", maxWidth: 520, alignSelf: "center", paddingHorizontal: 22 },
  body: { flex: 1, width: "100%", maxWidth: 520, alignSelf: "center", paddingHorizontal: 22 },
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
  createButton: { marginTop: 0 },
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
});
