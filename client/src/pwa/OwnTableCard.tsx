import { Pressable, StyleSheet, Text, View } from "react-native";
import { isRtl, t } from "@/i18n";
import { openCreateTable, useCanHost, useInTab } from "@/pwa/install";

/** Browser tab only, under an invite: tells a guest they can open a table too, by signing in or by installing first. */
export function OwnTableCard() {
  const canHost = useCanHost();
  const inTab = useInTab();
  if (!inTab || canHost === null) return null;
  const align = isRtl() ? "right" : "left";
  return (
    <View style={styles.card}>
      <Text style={[styles.title, { textAlign: align }]}>{t("installTitle")}</Text>
      <Text style={[styles.body, { textAlign: align }]}>{t(canHost ? "signInToCreate" : "installBody")}</Text>
      <Pressable
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        onPress={openCreateTable}
        accessibilityRole="button"
      >
        <Text style={styles.buttonText}>{t(canHost ? "createTable" : "installButton")}</Text>
      </Pressable>
    </View>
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
  button: { marginTop: 6, alignItems: "center", backgroundColor: "#f3a66f", borderRadius: 999, paddingVertical: 11 },
  buttonText: { color: "#2a130a", fontWeight: "900", fontSize: 14 },
  pressed: { opacity: 0.84 },
});
