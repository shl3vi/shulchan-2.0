import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Linking from "expo-linking";
import { StatusBar } from "expo-status-bar";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { sendSupportMessage, SUPPORT_LIMITS } from "@/game/api";
import { errorText } from "@/game/errors";
import { CONTACT_EMAIL } from "@/game/support";
import { isRtl, t } from "@/i18n";

const categories = ["bug", "suggestion", "complaint"] as const;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function SupportScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const align = isRtl() ? "right" : "left";
  const textWidth = useWindowDimensions().width - 44;
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [category, setCategory] = useState<(typeof categories)[number]>("bug");
  const [message, setMessage] = useState("");
  const [state, setState] = useState<"writing" | "sending" | "sent">("writing");
  const [problem, setProblem] = useState<string | null>(null);
  const [emailTouched, setEmailTouched] = useState(false);
  const emailOk = EMAIL.test(email.trim());
  const ready = name.trim().length > 0 && emailOk && message.trim().length > 0 && state === "writing";

  /** Thanks the player only once the server has the message. If it fails, everything they typed stays. */
  async function send() {
    if (!ready) return;
    setState("sending");
    setProblem(null);
    try {
      await sendSupportMessage({ name, email, category, message });
      setState("sent");
    } catch (cause) {
      setProblem(errorText(cause));
      setState("writing");
    }
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 20 }]}>
      <StatusBar style="light" />
      <View style={[styles.header, isRtl() && styles.headerRtl]}>
        <Pressable onPress={() => router.back()} hitSlop={8} accessibilityLabel={t("cancel")}>
          <Ionicons name={isRtl() ? "chevron-forward" : "chevron-back"} size={26} color="#f7f7fc" />
        </Pressable>
        <Text style={styles.title}>{t("support")}</Text>
      </View>
      <ScrollView
        style={{ width: textWidth }}
        contentContainerStyle={[styles.form, { width: textWidth }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {state === "sent" ? (
          <Text style={[styles.thanks, { textAlign: align }]}>{t("supportThanks")}</Text>
        ) : (
        <>
          <Text style={[styles.label, { textAlign: align }]}>{t("supportName")}</Text>
          <TextInput style={[styles.input, { textAlign: align }]} value={name} onChangeText={setName} maxLength={SUPPORT_LIMITS.name} editable={state === "writing"} placeholderTextColor="#78716c" />
          <Text style={[styles.label, { textAlign: align }]}>{t("supportEmail")}</Text>
          <TextInput
            style={[styles.input, emailTouched && !emailOk && styles.inputInvalid, { textAlign: align }]}
            value={email}
            onChangeText={setEmail}
            maxLength={SUPPORT_LIMITS.email}
            editable={state === "writing"}
            onBlur={() => setEmailTouched(true)}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            placeholderTextColor="#78716c"
          />
          {emailTouched && !emailOk ? (
            <Text style={[styles.invalid, { textAlign: align }]}>{t("supportEmailInvalid")}</Text>
          ) : null}
          <Text style={[styles.label, { textAlign: align }]}>{t("supportCategory")}</Text>
          <View style={[styles.categories, isRtl() && styles.categoriesRtl]}>
            {categories.map((item) => {
              const selected = item === category;
              const label = item === "bug" ? t("supportBug") : item === "suggestion" ? t("supportSuggestion") : t("supportComplaint");
              return (
                <Pressable
                  key={item}
                  style={[styles.category, selected && styles.categorySelected]}
                  disabled={state !== "writing"}
                  onPress={() => setCategory(item)}
                >
                  <Text style={[styles.categoryText, selected && styles.categoryTextSelected]}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={[styles.label, { textAlign: align }]}>{t("supportMessage")}</Text>
          <TextInput
            style={[styles.input, styles.message, { textAlign: align }]}
            value={message}
            onChangeText={setMessage}
            maxLength={SUPPORT_LIMITS.message}
            editable={state === "writing"}
            multiline
            placeholderTextColor="#78716c"
          />
          {problem ? <Text style={[styles.problem, { textAlign: align }]} accessibilityLiveRegion="polite">{problem}</Text> : null}
          <Pressable
            style={({ pressed }) => [styles.send, !ready && styles.sendDisabled, pressed && ready && styles.pressed]}
            disabled={!ready}
            onPress={() => void send()}
            accessibilityRole="button"
            accessibilityState={{ disabled: !ready, busy: state === "sending" }}
          >
            <Text style={styles.sendText}>{t("supportSend")}</Text>
          </Pressable>
        </>
        )}
        <Text style={[styles.also, { textAlign: align }]}>
          {t("supportAlso")}{" "}
          <Text
            style={styles.alsoLink}
            onPress={() => void Linking.openURL(`mailto:${CONTACT_EMAIL}`)}
            accessibilityRole="link"
          >
            {CONTACT_EMAIL}
          </Text>
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#090b16", paddingHorizontal: 22 },
  header: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
  form: { paddingBottom: 12 },
  headerRtl: { flexDirection: "row-reverse" },
  title: { color: "#f7f7fc", fontSize: 22, fontWeight: "900" },
  label: { color: "#a6a8b8", fontSize: 13, fontWeight: "700", marginBottom: 6, marginTop: 12 },
  inputInvalid: { borderColor: "#fecaca" },
  invalid: { color: "#fecaca", fontSize: 13, marginTop: 6 },
  input: {
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(205, 210, 255, 0.18)",
    backgroundColor: "rgba(20, 23, 42, 0.82)",
    color: "#f7f7fc",
    paddingHorizontal: 14,
    fontSize: 16,
  },
  message: { minHeight: 120, paddingTop: 12, textAlignVertical: "top" },
  categories: { flexDirection: "row", gap: 8 },
  categoriesRtl: { flexDirection: "row-reverse" },
  category: {
    flex: 1,
    minHeight: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(205, 210, 255, 0.18)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  categorySelected: { backgroundColor: "rgba(168, 178, 255, 0.18)", borderColor: "#a8b2ff" },
  categoryText: { color: "#c7c9d9", fontSize: 14, fontWeight: "700" },
  categoryTextSelected: { color: "#f7f7fc" },
  send: {
    marginTop: 20,
    minHeight: 52,
    borderRadius: 16,
    backgroundColor: "#e8a06a",
    alignItems: "center",
    justifyContent: "center",
  },
  problem: { color: "#ff9d94", fontSize: 14, marginTop: 14 },
  sendDisabled: { opacity: 0.45 },
  sendText: { color: "#2a130a", fontSize: 17, fontWeight: "900" },
  pressed: { opacity: 0.8 },
  thanks: { color: "#f7f7fc", fontSize: 18, fontWeight: "700", lineHeight: 26 },
  also: { color: "#a6a8b8", fontSize: 15, lineHeight: 22, marginTop: 22, width: "100%" },
  alsoLink: { color: "#a8b2ff", fontWeight: "800" },
});
