import { useState } from "react";
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { MAX_REPORT_NOTE, reportPlayer, type ReportReason } from "@/game/api";
import { errorText } from "@/game/errors";
import type { Credentials } from "@/game/types";
import { isRtl, t } from "@/i18n";

const REASONS = [
  ["name", "reportName"],
  ["camera", "reportCamera"],
  ["microphone", "reportMic"],
] as const;

type Props = {
  credentials: Credentials;
  targetId: string;
  targetName: string;
  /** Closed without sending. */
  onCancel: () => void;
  /** Sent, and the player has read that it was. */
  onDone: () => void;
};

/** Reports a player: what it is about, and what happened in the player's own words if they want to say. */
export function ReportDialog({ credentials, targetId, targetName, onCancel, onDone }: Props) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState("");
  const [state, setState] = useState<"writing" | "sending" | "sent">("writing");
  const [problem, setProblem] = useState<string | null>(null);
  const rtl = isRtl();
  const align = { textAlign: rtl ? "right" : "left" } as const;
  const ready = reason != null && state === "writing";
  const close = state === "sent" ? onDone : onCancel;

  async function send() {
    if (!reason || state !== "writing") return;
    setState("sending");
    setProblem(null);
    try {
      await reportPlayer(credentials.gameId, credentials.playerId, credentials.playerSecret, targetId, reason, note);
      setState("sent");
    } catch (cause) {
      setProblem(errorText(cause));
      setState("writing");
    }
  }

  return (
    // A tap outside does not close it, so a note half written is not lost by accident.
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      <KeyboardAvoidingView behavior="padding" style={styles.backdrop}>
        <View style={styles.card} accessibilityViewIsModal>
          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" bounces={false}>
            {state === "sent" ? (
              <>
                <Text style={[styles.title, align]}>{t("reportSent")}</Text>
                <Text style={[styles.text, align]}>{t("reportSentBody")}</Text>
                <View style={styles.actions}>
                  <Pressable style={({ pressed }) => [styles.button, styles.primary, pressed && styles.pressed]} onPress={onDone} accessibilityRole="button">
                    <Text style={styles.primaryText}>{t("reportDone")}</Text>
                  </Pressable>
                </View>
              </>
            ) : (
              <>
                <Text style={[styles.title, align]}>{t("reportTitle", { name: targetName })}</Text>
                <Text style={[styles.label, align]}>{t("reportProblem")}</Text>
                <View style={[styles.reasons, rtl && styles.rtl]} accessibilityRole="radiogroup">
                  {REASONS.map(([value, label]) => (
                    <Pressable
                      key={value}
                      style={[styles.reason, reason === value && styles.reasonOn]}
                      onPress={() => setReason(value)}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: reason === value }}
                    >
                      <Text style={[styles.reasonText, reason === value && styles.reasonTextOn]}>{t(label)}</Text>
                    </Pressable>
                  ))}
                </View>
                <Text style={[styles.label, align]}>{t("reportNote")}</Text>
                <TextInput
                  style={[styles.input, align]}
                  value={note}
                  onChangeText={setNote}
                  multiline
                  maxLength={MAX_REPORT_NOTE}
                  editable={state === "writing"}
                  accessibilityLabel={t("reportNote")}
                />
                <View style={[styles.hints, rtl && styles.rtl]}>
                  <Text style={[styles.hint, styles.hintText, align]}>{t("reportNotePrivate")}</Text>
                  <Text style={styles.hint}>{`${note.length}/${MAX_REPORT_NOTE}`}</Text>
                </View>
                {problem ? <Text style={[styles.problem, align]} accessibilityLiveRegion="polite">{problem}</Text> : null}
                <View style={[styles.actions, rtl && styles.rtl]}>
                  <Pressable style={({ pressed }) => [styles.button, styles.dismiss, pressed && styles.pressed]} onPress={onCancel} accessibilityRole="button">
                    <Text style={styles.dismissText}>{t("cancel")}</Text>
                  </Pressable>
                  <Pressable
                    style={({ pressed }) => [styles.button, styles.primary, !ready && styles.off, pressed && ready && styles.pressed]}
                    disabled={!ready}
                    onPress={() => void send()}
                    accessibilityRole="button"
                    accessibilityState={{ disabled: !ready, busy: state === "sending" }}
                  >
                    <Text style={styles.primaryText}>{t("reportSend")}</Text>
                  </Pressable>
                </View>
              </>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(3, 4, 12, 0.68)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  card: {
    width: "100%",
    maxWidth: 360,
    flexShrink: 1,
    backgroundColor: "#14172a",
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "rgba(205, 210, 255, 0.2)",
  },
  body: { padding: 20, gap: 10 },
  rtl: { flexDirection: "row-reverse" },
  title: { color: "#f7f7fc", fontSize: 20, fontWeight: "900" },
  text: { color: "#a6a8b8", fontSize: 15, lineHeight: 21 },
  label: { color: "#c8ceff", fontSize: 14, fontWeight: "700", marginTop: 4 },
  reasons: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  reason: {
    flexGrow: 1,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(205, 210, 255, 0.18)",
    backgroundColor: "rgba(168, 178, 255, 0.12)",
  },
  reasonOn: { backgroundColor: "#a8b2ff", borderColor: "#a8b2ff" },
  reasonText: { color: "#f7f7fc", fontSize: 15, fontWeight: "700" },
  reasonTextOn: { color: "#171b35" },
  input: {
    minHeight: 96,
    maxHeight: 160,
    textAlignVertical: "top",
    backgroundColor: "rgba(8, 10, 23, 0.78)",
    color: "white",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(198, 203, 255, 0.2)",
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 16,
  },
  hints: { flexDirection: "row", gap: 12 },
  hintText: { flex: 1 },
  hint: { color: "#a6a8b8", fontSize: 13 },
  problem: { color: "#ff9d94", fontSize: 14 },
  actions: { flexDirection: "row", gap: 10, marginTop: 6 },
  button: { flex: 1, minHeight: 46, borderRadius: 14, alignItems: "center", justifyContent: "center", paddingHorizontal: 12 },
  pressed: { opacity: 0.84 },
  off: { opacity: 0.45 },
  dismiss: { backgroundColor: "rgba(20, 23, 42, 0.72)", borderWidth: 1, borderColor: "rgba(205, 210, 255, 0.18)" },
  dismissText: { color: "#c8ceff", fontSize: 15, fontWeight: "800" },
  primary: { backgroundColor: "#f3a66f" },
  primaryText: { color: "#2a130a", fontSize: 15, fontWeight: "800" },
});
