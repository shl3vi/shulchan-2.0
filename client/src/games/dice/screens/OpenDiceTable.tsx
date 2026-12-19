import { useEffect } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { diceCount, RULES, type DiceRules } from "@/games/dice/model/card";
import { chooseRules, useRulesChoice } from "@/games/dice/model/rulesChoice";
import { DieFace } from "@/games/dice/screens/Die";
import { isRtl, t, type MessageKey } from "@/i18n";
import { lobby } from "@/ui/lobby/lobbyStyles";

const OPTION: Record<DiceRules, { name: MessageKey; sub: MessageKey }> = {
  na: { name: "dcRulesNa", sub: "dcRulesNaSub" },
  sc: { name: "dcRulesScName", sub: "dcRulesScSub" },
  maxi: { name: "dcRulesMaxiName", sub: "dcRulesMaxiSub" },
};

/**
 * The host picks the table's Yatzy rules: North American, Scandinavian or Maxi Yatzy. The page
 * starts on the rules this phone last opened a table with.
 */
export function OpenDiceTable({ onChange }: { onChange: (settings: object | null) => void }) {
  const choice = useRulesChoice();
  const align = isRtl() ? "right" : "left";
  useEffect(() => {
    onChange(choice.loaded ? { rules: choice.rules } : null);
  }, [onChange, choice.loaded, choice.rules]);

  return (
    <>
      <Text style={[lobby.label, { textAlign: align }]}>{t("dcRulesLabel")}</Text>
      <View style={styles.options} accessibilityRole="radiogroup" accessibilityLabel={t("dcRulesLabel")}>
        {RULES.map((rules) => {
          const on = choice.loaded && choice.rules === rules;
          return (
            <Pressable
              key={rules}
              style={({ pressed }) => [styles.option, isRtl() && styles.rowRtl, on && styles.optionOn, pressed && lobby.pressed]}
              onPress={() => chooseRules(rules)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
            >
              <View style={[styles.ring, on && styles.ringOn]}>{on ? <View style={styles.dot} /> : null}</View>
              <View style={styles.words}>
                <Text style={[styles.name, { textAlign: align }]}>{t(OPTION[rules].name)}</Text>
                <Text style={[styles.sub, { textAlign: align }]}>{t(OPTION[rules].sub)}</Text>
              </View>
              <View style={styles.dice}>
                <DieFace face={diceCount(rules)} size={24} />
                <Text style={styles.diceText} numberOfLines={1}>{t("dcDice", { n: diceCount(rules) })}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
      <Text style={[lobby.nameHint, { textAlign: align }]}>{t("dcRulesHint")}</Text>
    </>
  );
}

const styles = StyleSheet.create({
  options: { gap: 8 },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(198, 203, 255, 0.2)",
    backgroundColor: "rgba(8, 10, 23, 0.72)",
  },
  rowRtl: { flexDirection: "row-reverse" },
  optionOn: { borderColor: "#a8b2ff", backgroundColor: "rgba(168, 178, 255, 0.12)" },
  ring: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: "rgba(198, 203, 255, 0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  ringOn: { borderColor: "#a8b2ff" },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: "#a8b2ff" },
  words: { flex: 1, minWidth: 0, gap: 3 },
  name: { color: "#fafaf9", fontWeight: "800", fontSize: 16 },
  sub: { color: "#a6a8c8", fontSize: 13, lineHeight: 17 },
  dice: { width: 58, alignItems: "center", gap: 2 },
  diceText: { color: "#c8ceff", fontSize: 11, fontWeight: "800" },
});
