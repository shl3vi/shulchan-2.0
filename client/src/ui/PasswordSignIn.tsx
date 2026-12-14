import { useRef, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputInstance } from "react-native";
import { isRtl, t } from "@/i18n";

type Props = {
  /** True while any sign-in is running, so only one can start. */
  busy: boolean;
  /** Signs in. The screen that owns the sign-in handles errors and saving the host, as it does for Google and Apple. */
  onSubmit: (username: string, password: string) => Promise<void>;
};

/**
 * The username and password way in, under Google and Apple with an "or" between. There is no sign-up: accounts are
 * made on the server. Sign-up, when it comes, can sit under this form as a link to its own screen.
 */
export function PasswordSignIn({ busy, onSubmit }: Props) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const passwordInput = useRef<TextInputInstance>(null);
  const align = isRtl() ? "right" : "left";
  const ready = username.trim().length > 0 && password.length > 0 && !busy;

  function submit() {
    if (!ready) return;
    void onSubmit(username, password).then(() => setPassword(""));
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.divider} accessibilityRole="text">
        <View style={styles.line} />
        <Text style={styles.or}>{t("signInOr")}</Text>
        <View style={styles.line} />
      </View>
      <TextInput
        style={[styles.input, { textAlign: align }]}
        value={username}
        onChangeText={setUsername}
        placeholder={t("username")}
        placeholderTextColor="#73758b"
        accessibilityLabel={t("username")}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username"
        textContentType="username"
        returnKeyType="next"
        onSubmitEditing={() => passwordInput.current?.focus()}
        submitBehavior="submit"
        editable={!busy}
        maxLength={32}
      />
      <TextInput
        ref={passwordInput}
        style={[styles.input, { textAlign: align }]}
        value={password}
        onChangeText={setPassword}
        placeholder={t("password")}
        placeholderTextColor="#73758b"
        accessibilityLabel={t("password")}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={submit}
        editable={!busy}
        maxLength={256}
      />
      <Pressable
        style={({ pressed }) => [styles.button, !ready && styles.buttonOff, pressed && ready && styles.buttonPressed]}
        disabled={!ready}
        onPress={submit}
        accessibilityRole="button"
        accessibilityState={{ disabled: !ready, busy }}
      >
        <Text style={styles.buttonText}>{busy ? t("signingIn") : t("signInWithPassword")}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  divider: { flexDirection: "row", alignItems: "center", gap: 12, marginVertical: 6 },
  line: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: "rgba(205, 210, 255, 0.28)" },
  or: { color: "#a6a8b8", fontSize: 13, fontWeight: "600", textTransform: "lowercase" },
  input: {
    backgroundColor: "rgba(8, 10, 23, 0.78)",
    color: "white",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(198, 203, 255, 0.2)",
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 16,
  },
  button: {
    minHeight: 40,
    borderRadius: 20,
    backgroundColor: "#a8b2ff",
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonOff: { opacity: 0.45 },
  buttonPressed: { opacity: 0.8 },
  buttonText: { color: "#171b35", fontWeight: "700", fontSize: 14 },
});
