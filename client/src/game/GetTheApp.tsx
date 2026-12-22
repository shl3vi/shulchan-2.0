import { useState } from "react";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { isWeb } from "@/game/api";
import { webStoreUrl } from "@/game/remoteConfig";
import { useRemoteConfig } from "@/game/UpdateNotice";
import { isRtl, t } from "@/i18n";
import { useCanHost } from "@/pwa/install";

const DISMISSED = "shulchan.getTheApp.dismissed";

function wasDismissed() {
  try {
    return globalThis.sessionStorage?.getItem(DISMISSED) === "1";
  } catch {
    return false;
  }
}

function rememberDismissed() {
  try {
    globalThis.sessionStorage?.setItem(DISMISSED, "1");
  } catch {
    // Closed for this page only.
  }
}

/**
 * Browser only: asks a guest to get the app, with a link to the store for their phone.
 * `card` sits on a page. `strip` sits above the table and can be closed for the visit.
 * The installed web app never shows it: whoever is there already has LOOCHKA on this device.
 */
export function GetTheApp({ variant }: { variant: "card" | "strip" }) {
  const canHost = useCanHost();
  useRemoteConfig();
  const [closed, setClosed] = useState(wasDismissed);
  const url = isWeb ? webStoreUrl() : "";
  if (!isWeb || canHost !== false || !url || (variant === "strip" && closed)) return null;
  const align = isRtl() ? "right" : "left";

  const open = () => {
    void Linking.openURL(url).catch(() => undefined);
  };

  if (variant === "strip") {
    return (
      <View style={[styles.strip, isRtl() && styles.reverse]}>
        <Ionicons name="phone-portrait-outline" size={18} color="#f3a66f" />
        <Text style={[styles.stripText, { textAlign: align }]} numberOfLines={2}>{t("getAppTitle")}</Text>
        <Pressable style={styles.stripButton} onPress={open} hitSlop={6}>
          <Text style={styles.buttonText}>{t("getApp")}</Text>
        </Pressable>
        <Pressable
          onPress={() => {
            rememberDismissed();
            setClosed(true);
          }}
          hitSlop={10}
          accessibilityRole="button"
        >
          <Ionicons name="close" size={18} color="#a6a8b8" />
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <Text style={[styles.title, { textAlign: align }]}>{t("getAppTitle")}</Text>
      <Text style={[styles.body, { textAlign: align }]}>{t("getAppBody")}</Text>
      <Pressable style={styles.cardButton} onPress={open}>
        <Ionicons name="download-outline" size={18} color="#2a130a" />
        <Text style={styles.buttonText}>{t("getApp")}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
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
  cardButton: {
    marginTop: 6,
    flexDirection: "row",
    alignSelf: "stretch",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#f3a66f",
    borderRadius: 999,
    paddingVertical: 11,
  },
  buttonText: { color: "#2a130a", fontWeight: "900", fontSize: 14 },
  strip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: "#14172a",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(243, 166, 111, 0.3)",
  },
  reverse: { flexDirection: "row-reverse" },
  stripText: { flex: 1, color: "#f7f7fc", fontWeight: "700", fontSize: 13 },
  stripButton: { backgroundColor: "#f3a66f", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7, flexShrink: 0 },
});
