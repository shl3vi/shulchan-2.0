import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Clipboard from "expo-clipboard";
import { isRtl, t, type MessageKey } from "@/i18n";
import { askToInstall, useInstall } from "@/pwa/install";
import type { InstallWay } from "@/pwa/installWay";
import { lobby } from "@/ui/lobby/lobbyStyles";

type Step = { icon: keyof typeof Ionicons.glyphMap; text: MessageKey };

const OPEN_IT: Step = { icon: "log-in-outline", text: "installOpen" };
const STEPS: Record<InstallWay, Step[]> = {
  // The button above does the installing.
  prompt: [OPEN_IT],
  ios: [
    { icon: "share-outline", text: "installIosShare" },
    { icon: "add-circle-outline", text: "installIosAdd" },
    { icon: "toggle-outline", text: "installIosWebApp" },
    OPEN_IT,
  ],
  mac: [{ icon: "desktop-outline", text: "installMacDock" }, OPEN_IT],
  menu: [{ icon: "ellipsis-vertical", text: "installMenu" }, OPEN_IT],
  "in-app": [
    { icon: "copy-outline", text: "installInApp" },
    { icon: "globe-outline", text: "installInAppPaste" },
  ],
};

/**
 * What "Create a new table" shows in a browser tab: opening a table needs the installed web app, and a sign-in there.
 * Where the browser can install by itself there is a button for it; everywhere else, the steps for this device.
 */
export function InstallSteps() {
  const { way, justInstalled } = useInstall();
  const [copied, setCopied] = useState(false);
  const align = isRtl() ? "right" : "left";
  const steps = STEPS[way];

  return (
    <View style={[lobby.felt, styles.card]}>
      <Text style={[styles.title, { textAlign: align }]}>{t("installPageTitle")}</Text>
      <Text style={[styles.body, { textAlign: align }]}>{t(justInstalled ? "installDone" : "installPageBody")}</Text>
      {!justInstalled && way === "prompt" ? (
        <Button icon="download-outline" label={t("installButton")} onPress={() => void askToInstall().catch(() => undefined)} />
      ) : null}
      {justInstalled ? null : steps.map((step, index) => (
        <View key={step.text} style={[styles.step, isRtl() && styles.reverse]}>
          <View style={styles.stepIcon}>
            <Ionicons name={step.icon} size={20} color="#f3a66f" />
          </View>
          <Text style={[styles.stepText, { textAlign: align }]}>{steps.length > 1 ? `${index + 1}. ${t(step.text)}` : t(step.text)}</Text>
        </View>
      ))}
      {way === "in-app" ? (
        <Button
          icon={copied ? "checkmark" : "copy-outline"}
          label={t(copied ? "copied" : "copy")}
          onPress={() => void Clipboard.setStringAsync(location.href).then(() => setCopied(true)).catch(() => undefined)}
        />
      ) : null}
    </View>
  );
}

function Button({ icon, label, onPress }: { icon: Step["icon"]; label: string; onPress: () => void }) {
  return (
    <Pressable
      style={({ pressed }) => [lobby.deal, styles.button, isRtl() && styles.reverse, pressed && lobby.pressed]}
      onPress={onPress}
      accessibilityRole="button"
    >
      <Ionicons name={icon} size={20} color="#2a130a" />
      <Text style={lobby.dealText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { gap: 14 },
  title: { color: "#f7f7fc", fontSize: 19, lineHeight: 25, fontWeight: "900" },
  body: { color: "#c8ceff", fontSize: 15, lineHeight: 22 },
  button: { marginTop: 0, flexDirection: "row", justifyContent: "center", gap: 8 },
  reverse: { flexDirection: "row-reverse" },
  step: { flexDirection: "row", alignItems: "center", gap: 12 },
  stepIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: "rgba(243, 166, 111, 0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  stepText: { flex: 1, color: "#e4e6f5", fontSize: 15, lineHeight: 21 },
});
