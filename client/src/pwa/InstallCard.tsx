import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Clipboard from "expo-clipboard";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { isRtl, t, type MessageKey } from "@/i18n";
import { askToInstall, useCanHost, useInstall } from "@/pwa/install";
import type { InstallWay } from "@/pwa/installWay";
import { BottomSheet } from "@/ui/BottomSheet";

type Step = { icon: keyof typeof Ionicons.glyphMap; text: MessageKey };

const STEPS: Record<Exclude<InstallWay, "prompt">, Step[]> = {
  ios: [
    { icon: "share-outline", text: "installIosShare" },
    { icon: "add-circle-outline", text: "installIosAdd" },
    { icon: "toggle-outline", text: "installIosWebApp" },
    { icon: "log-in-outline", text: "installOpen" },
  ],
  mac: [
    { icon: "desktop-outline", text: "installMacDock" },
    { icon: "log-in-outline", text: "installOpen" },
  ],
  menu: [
    { icon: "ellipsis-vertical", text: "installMenu" },
    { icon: "log-in-outline", text: "installOpen" },
  ],
  "in-app": [
    { icon: "copy-outline", text: "installInApp" },
    { icon: "globe-outline", text: "installInAppPaste" },
  ],
};

/**
 * Browser only: opening a table needs the installed web app, so this asks for it. Where the browser can install by
 * itself the button does it; everywhere else it opens the steps for this device. `onSteps` opens `InstallSheet`,
 * which the screen draws last.
 */
export function InstallCard({ onSteps }: { onSteps: () => void }) {
  const canHost = useCanHost();
  const { way, justInstalled } = useInstall();
  if (canHost !== false) return null;
  const align = isRtl() ? "right" : "left";

  async function install() {
    const asked = way === "prompt" && (await askToInstall().catch(() => false));
    if (!asked) onSteps();
  }

  return (
    <View style={styles.card}>
      <Text style={[styles.title, { textAlign: align }]}>{t("installTitle")}</Text>
      <Text style={[styles.body, { textAlign: align }]}>{t(justInstalled ? "installDone" : "installBody")}</Text>
      {justInstalled ? null : (
        <Pressable
          style={({ pressed }) => [styles.button, isRtl() && styles.reverse, pressed && styles.pressed]}
          onPress={() => void install()}
          accessibilityRole="button"
        >
          <Ionicons name="download-outline" size={18} color="#2a130a" />
          <Text style={styles.buttonText}>{t("installButton")}</Text>
        </Pressable>
      )}
    </View>
  );
}

export function InstallSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { way } = useInstall();
  const [copied, setCopied] = useState(false);
  const align = isRtl() ? "right" : "left";
  const steps = STEPS[way === "prompt" ? "menu" : way];

  return (
    <BottomSheet visible={visible} onClose={onClose} style={[styles.sheet, { paddingBottom: insets.bottom + 20 }]}>
      <View style={[styles.header, isRtl() && styles.reverse]}>
        <Text style={[styles.sheetTitle, { textAlign: align }]}>{t("installSheetTitle")}</Text>
        <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel={t("cancel")}>
          <Ionicons name="close" size={22} color="#c7c9d9" />
        </Pressable>
      </View>
      {steps.map((step, index) => (
        <View key={step.text} style={[styles.step, isRtl() && styles.reverse]}>
          <View style={styles.stepIcon}>
            <Ionicons name={step.icon} size={20} color="#f3a66f" />
          </View>
          <Text style={[styles.stepText, { textAlign: align }]}>{`${index + 1}. ${t(step.text)}`}</Text>
        </View>
      ))}
      {way === "in-app" ? (
        <Pressable
          style={({ pressed }) => [styles.button, isRtl() && styles.reverse, pressed && styles.pressed]}
          onPress={() => void Clipboard.setStringAsync(location.href).then(() => setCopied(true)).catch(() => undefined)}
          accessibilityRole="button"
        >
          <Ionicons name={copied ? "checkmark" : "copy-outline"} size={18} color="#2a130a" />
          <Text style={styles.buttonText}>{t(copied ? "copied" : "copy")}</Text>
        </Pressable>
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  card: {
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    marginTop: 16,
    backgroundColor: "rgba(243, 166, 111, 0.08)",
    borderColor: "rgba(243, 166, 111, 0.4)",
    borderWidth: 1,
    borderRadius: 22,
    padding: 16,
    gap: 6,
  },
  title: { color: "#f3a66f", fontWeight: "900", fontSize: 16 },
  body: { color: "#c8ceff", fontSize: 14, lineHeight: 20 },
  button: {
    marginTop: 6,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#f3a66f",
    borderRadius: 999,
    paddingVertical: 11,
  },
  buttonText: { color: "#2a130a", fontWeight: "900", fontSize: 14 },
  pressed: { opacity: 0.84 },
  reverse: { flexDirection: "row-reverse" },
  sheet: {
    width: "100%",
    maxWidth: 520,
    marginHorizontal: "auto",
    backgroundColor: "#14172a",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: "rgba(205, 210, 255, 0.18)",
    paddingTop: 18,
    paddingHorizontal: 20,
    gap: 14,
  },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  sheetTitle: { flex: 1, color: "#f7f7fc", fontSize: 20, fontWeight: "900" },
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
