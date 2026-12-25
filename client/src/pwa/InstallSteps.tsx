import { useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Clipboard from "expo-clipboard";
import { isRtl, t, type MessageKey } from "@/i18n";
import { askToInstall, leaveInAppBrowser, useInstall } from "@/pwa/install";
import type { InstallWay } from "@/pwa/installWay";
import { lobby } from "@/ui/lobby/lobbyStyles";

type IconName = keyof typeof Ionicons.glyphMap;
/** `app` is a picture of LOOCHKA's own icon, so people know what to look for. */
type Step = { icon: IconName | "app"; text: MessageKey };

const OPEN_IT: Step = { icon: "app", text: "installOpen" };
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
  // The button above opens the browser.
  leave: [{ icon: "ellipsis-horizontal", text: "installLeaveByHand" }],
};

/**
 * What "Create a new table" shows in a browser tab that can't sign in (useCanHost): opening a table needs the installed web app, and a sign-in there.
 * Where the browser can install by itself there is a button for it; everywhere else, the steps for this device. After
 * a yes to the browser's question, it shows the icon to look for.
 */
export function InstallSteps() {
  const { way, progress } = useInstall();
  const [copied, setCopied] = useState(false);
  const align = isRtl() ? "right" : "left";
  const steps = STEPS[way];
  // Inside another app the way on is the phone's browser, whatever that browser then asks for.
  const inApp = way === "in-app" || way === "leave";

  if (progress !== "none") return <Installed adding={progress === "adding"} />;

  return (
    <View style={[lobby.felt, styles.card]}>
      <Text style={[styles.title, { textAlign: align }]}>{t(inApp ? "inAppTitle" : "installPageTitle")}</Text>
      <Text style={[styles.body, { textAlign: align }]}>{t(inApp ? "inAppBody" : "installPageBody")}</Text>
      {way === "prompt" ? (
        <Button icon="download-outline" label={t("installButton")} onPress={() => void askToInstall().catch(() => undefined)} />
      ) : null}
      {way === "leave" ? <Button icon="open-outline" label={t("installLeave")} onPress={() => void leaveInAppBrowser()} /> : null}
      {steps.map((step, index) => (
        <View key={step.text} style={[styles.step, isRtl() && styles.reverse]}>
          {step.icon === "app" ? <AppIcon size={38} /> : (
            <View style={styles.stepIcon}>
              <Ionicons name={step.icon} size={20} color="#f3a66f" />
            </View>
          )}
          <Text style={[styles.stepText, { textAlign: align }]}>{steps.length > 1 ? `${index + 1}. ${t(step.text)}` : t(step.text)}</Text>
        </View>
      ))}
      {inApp ? (
        <Button
          quiet={way === "leave"}
          icon={copied ? "checkmark" : "copy-outline"}
          label={t(copied ? "copied" : "copy")}
          onPress={() => void Clipboard.setStringAsync(location.href).then(() => setCopied(true)).catch(() => undefined)}
        />
      ) : null}
    </View>
  );
}

/** Shown from the yes on: first while the phone adds LOOCHKA, which can take a few seconds, then once it is there. */
function Installed({ adding }: { adding: boolean }) {
  return (
    <View style={[lobby.felt, styles.card, styles.installed]} accessibilityLiveRegion="polite">
      <View style={styles.homeIcon}>
        <AppIcon size={76} />
        <Text style={styles.homeIconName}>LOOCHKA</Text>
      </View>
      <Text style={[styles.title, styles.centered]}>{t(adding ? "installAddingTitle" : "installDoneTitle")}</Text>
      <Text style={[styles.body, styles.centered]}>{t(adding ? "installAdding" : "installDone")}</Text>
    </View>
  );
}

function AppIcon({ size }: { size: number }) {
  return (
    <Image
      source={{ uri: "/play/icons/icon-192.png" }}
      style={[styles.appIcon, { width: size, height: size, borderRadius: size * 0.23 }]}
      accessibilityIgnoresInvertColors
      alt=""
    />
  );
}

function Button({ icon, label, onPress, quiet }: { icon: IconName; label: string; onPress: () => void; quiet?: boolean }) {
  return (
    <Pressable
      style={({ pressed }) => [lobby.deal, styles.button, quiet && styles.quiet, isRtl() && styles.reverse, pressed && lobby.pressed]}
      onPress={onPress}
      accessibilityRole="button"
    >
      <Ionicons name={icon} size={20} color={quiet ? "#c8ceff" : "#2a130a"} />
      <Text style={[lobby.dealText, quiet && styles.quietText]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { gap: 14 },
  installed: { alignItems: "center", paddingVertical: 28 },
  centered: { textAlign: "center" },
  homeIcon: { alignItems: "center", gap: 7 },
  homeIconName: { color: "#f7f7fc", fontSize: 13, fontWeight: "600" },
  // The icon is as dark as the page, so a thin edge gives it its shape.
  appIcon: { borderWidth: 1, borderColor: "rgba(205, 210, 255, 0.28)" },
  title: { color: "#f7f7fc", fontSize: 19, lineHeight: 25, fontWeight: "900" },
  body: { color: "#c8ceff", fontSize: 15, lineHeight: 22 },
  button: { marginTop: 0, flexDirection: "row", justifyContent: "center", gap: 8 },
  quiet: { backgroundColor: "transparent", borderWidth: 1, borderColor: "rgba(198, 203, 255, 0.35)", shadowOpacity: 0, elevation: 0 },
  quietText: { color: "#c8ceff" },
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
