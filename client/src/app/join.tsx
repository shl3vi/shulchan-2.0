import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { StatusBar } from "expo-status-bar";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { isWeb } from "@/game/api";
import { useGameSession } from "@/game/GameSession";
import { nameProblem, playerName } from "@/game/name";
import { saveName, useSavedName } from "@/game/nameStore";
import { updateMode } from "@/game/remoteConfig";
import { UpdateNotice, useRemoteConfig } from "@/game/UpdateNotice";
import { isRtl, t } from "@/i18n";
import { errorText } from "@/game/errors";
import { useCanHost } from "@/pwa/install";
import { InstallCard, InstallSheet } from "@/pwa/InstallCard";

// Short codes are uppercase; older tables still use lowercase UUIDs.
function normalizeCode(code: string) {
  const trimmed = code.trim();
  return trimmed.includes("-") ? trimmed : trimmed.toUpperCase();
}

/** In the browser the share link carries the password after the "#", which the router does not read. */
function passwordInHash() {
  if (!isWeb || typeof location === "undefined") return undefined;
  return new URLSearchParams(location.hash.slice(1)).get("password") ?? undefined;
}

export default function JoinScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const session = useGameSession();
  const params = useLocalSearchParams<{ game?: string; password?: string }>();
  const [linkPassword] = useState(() => (typeof params.password === "string" ? params.password : passwordInHash()));
  const invite = typeof params.game === "string" && typeof linkPassword === "string" && params.game && linkPassword;
  const [game, setGame] = useState(typeof params.game === "string" ? params.game : "");
  const [password, setPassword] = useState(linkPassword ?? "");
  const saved = useSavedName();
  /** What was typed. Untouched, the field holds the name used last time on this device (or in this browser). */
  const [typedName, setName] = useState<string | null>(null);
  const name = typedName ?? saved.name ?? "";
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const align = isRtl() ? "right" : "left";
  /** A browser tab has no home to go to: this page is its first. */
  const canHost = useCanHost();
  const [installSteps, setInstallSteps] = useState(false);
  useRemoteConfig();
  const mode = updateMode();
  const seatedName = playerName(name);
  const ready = seatedName != null && game.trim().length > 0 && password.trim().length > 0;

  useEffect(() => {
    if (mode === "force") return;
    if (session.ready && session.credentials) router.replace("/table");
  }, [mode, router, session.credentials, session.ready]);

  async function sit() {
    if (updateMode() === "force") return;
    if (session.credentials) {
      router.replace("/table");
      return;
    }
    if (!seatedName || !ready) {
      setError(nameProblem(name) === "blocked" ? t("nameRejected") : t("nameLength"));
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await session.join(seatedName, normalizeCode(game), password.trim());
      await saveName(seatedName);
      router.replace("/table");
    } catch (cause) {
      setError(errorText(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 36, paddingBottom: insets.bottom + 20 }]}>
      <StatusBar style="light" />
      {invite || !canHost ? null : (
        <Pressable style={[styles.home, { top: insets.top + 8 }]} onPress={() => router.dismissTo("/")} hitSlop={8}>
          <Ionicons name="home" size={20} color="#f7f7fc" />
        </Pressable>
      )}
      <Text style={styles.mark}>{invite ? t("invited") : t("joinTable")}</Text>
      {mode === "force" ? <UpdateNotice mode="force" /> : (
      <>
      <Text style={styles.tag}>{invite ? t("takeASeat") : t("joinWithCode")}</Text>
      <View style={styles.felt}>
        {invite ? null : (
          <>
            <Text style={[styles.label, { textAlign: align }]}>{t("tableId")}</Text>
            <TextInput
              style={[styles.input, styles.code]}
              value={game}
              onChangeText={setGame}
              autoCapitalize="characters"
              autoCorrect={false}
              placeholder="K7P2QX"
              placeholderTextColor="#6f7390"
            />
            <Text style={[styles.label, { textAlign: align }]}>{t("password")}</Text>
            <TextInput
              style={[styles.input, styles.code]}
              value={password}
              onChangeText={setPassword}
              keyboardType="number-pad"
              placeholder="123456"
              placeholderTextColor="#6f7390"
            />
          </>
        )}
        <Text style={[styles.label, { textAlign: align }]}>{t("yourName")}</Text>
        <TextInput
          style={[styles.input, { textAlign: align }]}
          value={name}
          onChangeText={setName}
          autoCapitalize="words"
          placeholder={t("enterYourName")}
          placeholderTextColor="#6f7390"
          maxLength={24}
        />
        <Text style={[styles.nameHint, { textAlign: align }]}>
          {saved.name && name.trim() === saved.name ? t("nameRememberedLast") : isWeb ? t("nameRememberedBrowser") : t("nameRemembered")}
        </Text>
        <Pressable style={[styles.deal, (busy || !ready) && styles.dealBusy]} disabled={busy || !ready} onPress={sit}>
          <Text style={styles.dealText}>{busy ? t("sittingDown") : t("sitDown")}</Text>
        </Pressable>
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </View>
      <InstallCard onSteps={() => setInstallSteps(true)} />
      </>
      )}
      <InstallSheet visible={installSteps} onClose={() => setInstallSteps(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#090b16", paddingHorizontal: 20 },
  home: {
    position: "absolute",
    left: 12,
    zIndex: 8,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "rgba(20, 23, 42, 0.82)",
    borderWidth: 1,
    borderColor: "rgba(205, 210, 255, 0.22)",
    alignItems: "center",
    justifyContent: "center",
  },
  mark: { color: "#f3a66f", fontSize: 28, fontWeight: "900", letterSpacing: 2, textAlign: "center" },
  tag: { color: "#c8ceff", textAlign: "center", marginTop: 8, marginBottom: 22, fontSize: 15 },
  // On a computer the form stays a phone-sized column in the middle.
  felt: {
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    backgroundColor: "rgba(20, 23, 42, 0.82)",
    borderRadius: 28,
    borderWidth: 1,
    borderColor: "rgba(205, 210, 255, 0.16)",
    padding: 18,
    gap: 8,
  },
  label: { color: "#c8ceff", fontWeight: "800", letterSpacing: 0.6 },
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
  code: { textAlign: "center", letterSpacing: 4, fontSize: 20, fontWeight: "800" },
  deal: { marginTop: 8, backgroundColor: "#f3a66f", borderRadius: 24, paddingVertical: 14, alignItems: "center" },
  dealBusy: { opacity: 0.7 },
  dealText: { color: "#2a130a", fontWeight: "900", fontSize: 18 },
  error: { color: "#fecaca", marginTop: 4 },
  nameHint: { color: "#a6a8b8", fontSize: 13, lineHeight: 18 },
});
