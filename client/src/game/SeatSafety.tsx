import { useState } from "react";
import { Pressable, StyleSheet, Text } from "react-native";
import { blockPlayer } from "@/game/api";
import { ReportDialog } from "@/game/ReportDialog";
import type { Credentials } from "@/game/types";
import { t } from "@/i18n";
import { ConfirmDialog } from "@/ui/ConfirmDialog";
import { errorText } from "@/game/errors";

export function SeatSafety({
  credentials,
  targetId,
  targetName,
  blocked,
  onClose,
}: {
  credentials: Credentials;
  targetId: string;
  targetName: string;
  blocked: boolean;
  onClose: () => void;
}) {
  const [reporting, setReporting] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function toggleBlock() {
    if (busy) return;
    setBusy(true);
    try {
      await blockPlayer(credentials.gameId, credentials.playerId, credentials.playerSecret, targetId, !blocked);
      onClose();
    } catch (cause) {
      setFailed(errorText(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Pressable style={styles.row} onPress={() => setReporting(true)}>
        <Text style={styles.label}>{t("reportSeat")}</Text>
      </Pressable>
      <Pressable style={styles.row} disabled={busy} onPress={() => void toggleBlock()}>
        <Text style={styles.label}>{blocked ? t("unblockSeat") : t("blockSeat")}</Text>
      </Pressable>
      {reporting ? (
        <ReportDialog
          credentials={credentials}
          targetId={targetId}
          targetName={targetName}
          onCancel={() => setReporting(false)}
          onDone={onClose}
        />
      ) : null}
      <ConfirmDialog
        visible={failed != null}
        title={blocked ? t("unblockSeat") : t("blockSeat")}
        message={failed ?? ""}
        dismissLabel={t("cancel")}
        onDismiss={() => setFailed(null)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    marginTop: 6,
    alignSelf: "stretch",
    alignItems: "center",
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: "rgba(168, 178, 255, 0.12)",
  },
  label: { color: "#f7f7fc", fontWeight: "700" },
});
