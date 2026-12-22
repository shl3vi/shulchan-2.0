import { useEffect, useState } from "react";
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import type { RunningClock } from "@/game/turnTime";
import { t } from "@/i18n";

/** The clock turns red for this many seconds before the server plays the turn. */
const URGENT_SECONDS = 10;

function Countdown({ leftMs, style }: { leftMs: number; style?: StyleProp<ViewStyle> }) {
  const [start] = useState(() => Date.now());
  const [now, setNow] = useState(start);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);
  const seconds = Math.max(0, Math.ceil((leftMs - (now - start)) / 1000));
  const urgent = seconds <= URGENT_SECONDS;
  return (
    <View pointerEvents="none" accessibilityLabel={t("turnSecondsLeft", { seconds })} style={[styles.pill, urgent ? styles.pillUrgent : null, style]}>
      <Text style={[styles.text, urgent ? styles.textUrgent : null]}>{seconds}</Text>
    </View>
  );
}

/** Seconds left in a player's turn, for their tile. The server plays the turn when it reaches zero. */
export function TurnClock({ clock, style }: { clock: RunningClock; style?: StyleProp<ViewStyle> }) {
  return <Countdown key={clock.stamp} leftMs={clock.leftMs} style={style} />;
}

const styles = StyleSheet.create({
  pill: {
    position: "absolute",
    minWidth: 28,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#f6d36b",
    backgroundColor: "rgba(12,10,9,0.85)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 5,
  },
  pillUrgent: { backgroundColor: "#dc2626", borderColor: "#fecaca" },
  text: { color: "#f6d36b", fontSize: 12, fontWeight: "900", fontVariant: ["tabular-nums"] },
  textUrgent: { color: "#fff" },
});
