import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { nameProblem } from "@/game/name";
import { saveName } from "@/game/nameStore";
import { useKeyboardInset } from "@/game/useKeyboardInset";
import { isRtl, t } from "@/i18n";
import { BottomSheet } from "@/ui/BottomSheet";
import { lobby } from "@/ui/lobby/lobbyStyles";

/** In a table form once a name is saved: who you sit down as, and the way to change it. */
export function PlayingAs({ name, onChange }: { name: string; onChange: () => void }) {
  const [before, after = ""] = t("playingAs").split("{name}");
  return (
    <View style={[styles.playingAs, isRtl() && styles.rowRtl]}>
      <View style={styles.playingAsBadge}>
        <Text style={styles.playingAsInitial}>{Array.from(name)[0]?.toUpperCase()}</Text>
      </View>
      <Text style={[styles.playingAsText, { textAlign: isRtl() ? "right" : "left" }]} numberOfLines={1}>
        {before}
        <Text style={styles.playingAsName}>{name}</Text>
        {after}
      </Text>
      <Pressable style={styles.playingAsChange} onPress={onChange} accessibilityRole="button" hitSlop={8}>
        <Text style={styles.playingAsChangeText}>{t("changeName")}</Text>
      </Pressable>
    </View>
  );
}

/**
 * The name at the table, typed and saved. A new name is for the next table: a seat already taken
 * keeps the name it was taken with, and the note says so.
 */
export function NameEditor({ saved, seatedAs, align, onSaved }: {
  saved: string | null;
  seatedAs: string | undefined;
  align: "left" | "right";
  onSaved: () => void;
}) {
  const [draft, setDraft] = useState(saved ?? "");
  const [problem, setProblem] = useState<string | null>(null);
  const unchanged = saved != null && draft.trim() === saved;

  async function save() {
    const issue = nameProblem(draft);
    if (issue) {
      setProblem(issue === "blocked" ? t("nameRejected") : t("nameLength"));
      return;
    }
    if (await saveName(draft)) onSaved();
  }

  return (
    <View style={styles.nameEditor}>
      <View style={styles.nameField}>
        <TextInput
          style={[lobby.input, styles.nameInput, isRtl() && styles.nameInputRtl, { textAlign: align }, problem != null && lobby.inputMissing]}
          value={draft}
          onChangeText={(value) => {
            setDraft(value);
            setProblem(null);
          }}
          autoFocus
          autoCapitalize="words"
          placeholder={t("enterYourName")}
          placeholderTextColor="#73758b"
          maxLength={24}
          accessibilityLabel={t("nameAtTable")}
          returnKeyType="done"
          onSubmitEditing={() => void save()}
        />
        {draft ? (
          <Pressable
            style={[styles.nameClear, isRtl() ? styles.nameClearRtl : null]}
            onPress={() => {
              setDraft("");
              setProblem(null);
            }}
            accessibilityRole="button"
            accessibilityLabel={t("clearName")}
          >
            <Ionicons name="close-circle" size={20} color="#8f91a3" />
          </Pressable>
        ) : null}
      </View>
      <Text style={[problem ? styles.nameProblem : lobby.nameHint, { textAlign: align }]}>{problem ?? t("nameHint")}</Text>
      {seatedAs ? (
        <View style={[styles.nameNote, isRtl() && styles.rowRtl]}>
          <Ionicons name="information-circle-outline" size={18} color="#a8b2ff" />
          <Text style={[styles.nameNoteText, { textAlign: align }]}>{t("nameNextTable", { name: seatedAs })}</Text>
        </View>
      ) : null}
      <Pressable
        style={[lobby.deal, styles.nameSave, unchanged && styles.dealOff]}
        disabled={unchanged}
        onPress={() => void save()}
        accessibilityRole="button"
      >
        <Text style={lobby.dealText}>{t("saveName")}</Text>
      </Pressable>
    </View>
  );
}

/** "Change" on a table page: the name editor in a sheet over the page, closed again once the name is saved. */
export function NameSheet({ visible, saved, onClose }: { visible: boolean; saved: string | null; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardInset();
  return (
    <BottomSheet visible={visible} onClose={onClose} style={[lobby.sheet, { paddingBottom: Math.max(insets.bottom, 18) + keyboard }]}>
      <View style={[lobby.sheetHeader, isRtl() && styles.rowRtl]}>
        <Text style={lobby.sheetTitle} numberOfLines={1}>{t("nameAtTable")}</Text>
        <Pressable
          style={({ pressed }) => [lobby.sheetClose, pressed && lobby.pressed]}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t("cancel")}
          hitSlop={8}
        >
          <Ionicons name="close" size={22} color="#c7c9d9" />
        </Pressable>
      </View>
      <NameEditor saved={saved} seatedAs={undefined} align={isRtl() ? "right" : "left"} onSaved={onClose} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  rowRtl: { flexDirection: "row-reverse" },
  nameProblem: { color: "#fecaca", fontSize: 13, lineHeight: 18 },
  nameEditor: { gap: 8 },
  nameField: { justifyContent: "center" },
  nameInput: { paddingRight: 44 },
  nameInputRtl: { paddingRight: 14, paddingLeft: 44 },
  nameClear: { position: "absolute", right: 2, width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  nameClearRtl: { right: undefined, left: 2 },
  nameNote: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 16,
    backgroundColor: "rgba(168, 178, 255, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(168, 178, 255, 0.28)",
  },
  nameNoteText: { flex: 1, color: "#d9dcf2", fontSize: 14, lineHeight: 20 },
  nameSave: { marginTop: 4 },
  dealOff: { opacity: 0.45 },
  playingAs: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 2,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: "rgba(8, 10, 23, 0.6)",
    borderWidth: 1,
    borderColor: "rgba(198, 203, 255, 0.14)",
  },
  playingAsBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(168, 178, 255, 0.16)",
    alignItems: "center",
    justifyContent: "center",
  },
  playingAsInitial: { color: "#c8ceff", fontWeight: "900", fontSize: 16 },
  playingAsText: { flex: 1, color: "#a6a8b8", fontSize: 15 },
  playingAsName: { color: "#f7f7fc", fontWeight: "800" },
  playingAsChange: { minHeight: 44, justifyContent: "center", paddingHorizontal: 4 },
  playingAsChangeText: { color: "#a8b2ff", fontWeight: "800", fontSize: 15 },
});
