import { useEffect, useState } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { DieFace } from "@/games/dice/screens/Die";
import { boxLabel, topBox } from "@/games/dice/screens/labels";
import {
  bestBox,
  isJoker,
  JOKER_BOXES,
  LOWER,
  scoreFor,
  totalOf,
  UPPER,
  UPPER_BONUS,
  upperTotal,
  type Category,
  type DicePlayer,
  type DiceRules,
} from "@/games/dice/model/card";
import { t } from "@/i18n";

/** A box that was just scored glows once, so everyone at the table sees where the points went. */
function useFlash(active: boolean) {
  const [glow] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!active) return;
    glow.setValue(1);
    Animated.timing(glow, { toValue: 0, duration: 1400, useNativeDriver: false }).start();
  }, [active, glow]);
  return glow;
}

function Box({
  category,
  player,
  dice,
  rules,
  stack = false,
  rowHeight = ROW,
  preview,
  selectable,
  selected,
  suggested,
  flash,
  tag = null,
  onSelect,
  children,
}: {
  category: Category;
  player: DicePlayer;
  dice: number[];
  rules: DiceRules;
  /** The label above the cell, for the row of six number boxes. Otherwise beside it. */
  stack?: boolean;
  rowHeight?: number;
  preview: boolean;
  selectable: boolean;
  selected: boolean;
  suggested: boolean;
  flash: boolean;
  /** A word beside the label, such as "Joker" when a second Yatzy fills this box in full. */
  tag?: string | null;
  onSelect: (category: Category) => void;
  children: React.ReactNode;
}) {
  const scored = player.scores[category];
  const open = scored === undefined;
  const points = open && preview ? scoreFor(category, dice, player, rules) : null;
  const glow = useFlash(flash);
  const background = glow.interpolate({ inputRange: [0, 1], outputRange: ["rgba(246,211,107,0)", "rgba(246,211,107,0.42)"] });
  return (
    <Pressable
      disabled={!selectable || !open}
      onPress={() => onSelect(category)}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled: !selectable || !open }}
      style={({ pressed }) => [stack ? styles.stack : [styles.row, { height: rowHeight }], pressed && selectable && open ? styles.rowPressed : null]}
    >
      <Animated.View style={[styles.rowGlow, { backgroundColor: background }]} pointerEvents="none" />
      {stack ? children : <View style={styles.rowLabel}>{children}</View>}
      <View
        style={[
          styles.cell,
          stack ? styles.cellStack : { height: rowHeight - 5 },
          open ? styles.cellOpen : styles.cellDone,
          points != null ? styles.cellPreview : null,
          suggested && !selected ? styles.cellSuggested : null,
          selected ? styles.cellSelected : null,
        ]}
      >
        <Text
          style={[
            styles.cellText,
            open ? styles.cellTextOpen : null,
            points != null ? (points > 0 ? styles.cellTextPreview : styles.cellTextZero) : null,
            !open && scored === 0 ? styles.cellTextZero : null,
            selected ? styles.cellTextSelected : null,
          ]}
        >
          {open ? (points == null ? "" : String(points)) : String(scored)}
        </Text>
        {tag ? (
          <View style={styles.tag} pointerEvents="none">
            <Text style={styles.tagText} numberOfLines={1}>{tag}</Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

/**
 * One player's card: the upper boxes on the left with the bonus meter, the lower boxes on the right.
 * While `preview` is on, every open box shows what the dice on the table would score there.
 */
export function Scorecard({
  title,
  player,
  dice,
  rules,
  preview,
  selectable,
  selected,
  flashCategory,
  onSelect,
}: {
  /** Whose card it is, shown on the Total row. */
  title: string;
  player: DicePlayer;
  dice: number[];
  rules: DiceRules;
  preview: boolean;
  selectable: boolean;
  selected: Category | null;
  flashCategory: Category | null;
  onSelect: (category: Category) => void;
}) {
  const upper = upperTotal(player);
  const bonus = UPPER_BONUS[rules];
  const bonusEarned = upper >= bonus.at;
  const suggestion = preview && selectable ? bestBox(player, dice, rules) : null;
  const shared = { player, dice, rules, preview, selectable, onSelect };
  // North American: a second Yatzy fills Full house and the straights in full. Say why the card shows 25, 30 and 40.
  const joker = preview && isJoker(dice, player, rules);
  const saved = rules === "maxi" ? (player.saved ?? 0) : 0;
  const bonusValue = bonusEarned ? `+${bonus.points}` : `${upper}/${bonus.at}`;
  const meterWidth = `${Math.min(100, (upper / bonus.at) * 100)}%` as const;
  const total = (
    <View style={styles.totalRow}>
      <Text style={styles.totalLabel} numberOfLines={1}>{`${title} · ${t("dcTotal")}`}</Text>
      {saved > 0 ? (
        <View style={styles.savedChip}>
          <Text style={styles.savedText} numberOfLines={1}>{t("dcSavedRolls", { n: saved })}</Text>
        </View>
      ) : null}
      <Text style={styles.totalValue}>{totalOf(player, rules)}</Text>
    </View>
  );
  const box = (category: Category, rowHeight: number) => (
    <Box
      key={category}
      category={category}
      rowHeight={rowHeight}
      selected={selected === category}
      suggested={suggestion === category}
      flash={flashCategory === category}
      tag={joker && JOKER_BOXES.includes(category) ? t("dcJoker") : null}
      {...shared}
    >
      <Text style={[styles.lowerLabel, category === topBox(rules) ? styles.fiveLabel : null]} numberOfLines={1}>
        {t(boxLabel(category, rules, true))}
      </Text>
    </Box>
  );

  if (rules !== "na") {
    // Scandinavian (15 boxes) and Maxi Yatzy (20): the six number boxes run across the top, so the
    // card is barely taller than the 13-box one. Maxi's rows are a little shorter to fit its 20.
    const lower = LOWER[rules];
    const split = Math.ceil(lower.length / 2);
    const rowHeight = rules === "maxi" ? 25 : ROW;
    return (
      <View style={styles.card}>
        <View style={styles.band}>
          {UPPER.map((category, index) => (
            <Box
              key={category}
              category={category}
              stack
              selected={selected === category}
              suggested={suggestion === category}
              flash={flashCategory === category}
              {...shared}
            >
              <DieFace face={index + 1} size={18} />
            </Box>
          ))}
        </View>
        <View style={styles.bonusLine}>
          <Text style={styles.bonusLabel}>{t("dcBonus")}</Text>
          <View style={[styles.meter, styles.meterFlex]}>
            <View style={[styles.meterFill, { width: meterWidth }, bonusEarned ? styles.meterFull : null]} />
          </View>
          <Text style={[styles.bonusValue, bonusEarned ? styles.bonusValueOn : null]}>{bonusValue}</Text>
        </View>
        <View style={styles.columns}>
          <View style={styles.half}>{lower.slice(0, split).map((category) => box(category, rowHeight))}</View>
          <View style={styles.half}>{lower.slice(split).map((category) => box(category, rowHeight))}</View>
        </View>
        {total}
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <View style={styles.columns}>
        <View style={styles.upper}>
          {UPPER.map((category, index) => (
            <Box
              key={category}
              category={category}
              selected={selected === category}
              suggested={suggestion === category}
              flash={flashCategory === category}
              {...shared}
            >
              <DieFace face={index + 1} size={20} />
              <Text style={styles.upperLabel} numberOfLines={1}>{t(boxLabel(category, rules))}</Text>
            </Box>
          ))}
          <View style={styles.bonus}>
            <View style={styles.bonusTop}>
              <Text style={styles.bonusLabel}>{t("dcBonus")}</Text>
              <Text style={[styles.bonusValue, bonusEarned ? styles.bonusValueOn : null]}>{bonusValue}</Text>
            </View>
            <View style={styles.meter}>
              <View style={[styles.meterFill, { width: meterWidth }, bonusEarned ? styles.meterFull : null]} />
            </View>
          </View>
        </View>
        <View style={styles.lower}>
          {LOWER.na.map((category) => box(category, ROW))}
          {player.fiveKindBonus > 0 ? (
            <View style={styles.extraFive}>
              <Text style={styles.extraFiveText}>{t("dcFiveBonus", { n: player.fiveKindBonus * 100 })}</Text>
            </View>
          ) : null}
        </View>
      </View>
      {total}
    </View>
  );
}

/** A row's height on the 13- and 15-box cards. */
const ROW = 28;

const styles = StyleSheet.create({
  card: {
    borderRadius: 22,
    padding: 8,
    backgroundColor: "rgba(20, 23, 42, 0.86)",
    backgroundImage: "linear-gradient(180deg, rgba(36,40,72,0.95) 0%, rgba(18,20,38,0.95) 100%)",
    borderWidth: 1,
    borderColor: "rgba(205, 210, 255, 0.16)",
    boxShadow: "0 12px 28px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.06)",
    gap: 6,
  },
  columns: { flexDirection: "row", gap: 10 },
  upper: { flex: 0.86, gap: 2 },
  lower: { flex: 1.14, gap: 2 },
  row: { flexDirection: "row", alignItems: "center", borderRadius: 10, paddingHorizontal: 4, gap: 6 },
  band: { flexDirection: "row", gap: 6 },
  stack: { flex: 1, alignItems: "center", gap: 4, paddingVertical: 3, borderRadius: 10 },
  half: { flex: 1, gap: 2 },
  bonusLine: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 6 },
  meterFlex: { flex: 1 },
  rowPressed: { backgroundColor: "rgba(246,211,107,0.12)" },
  rowGlow: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, borderRadius: 10 },
  rowLabel: { flex: 1, flexDirection: "row", alignItems: "center", gap: 7, minWidth: 0 },
  upperLabel: { color: "#a6a8c8", fontSize: 12, fontWeight: "700", flexShrink: 1 },
  lowerLabel: { color: "#dfe2ff", fontSize: 13, fontWeight: "700", flexShrink: 1 },
  fiveLabel: { color: "#f6d36b", fontWeight: "900" },
  cell: { minWidth: 40, borderRadius: 8, alignItems: "center", justifyContent: "center", paddingHorizontal: 6 },
  cellStack: { alignSelf: "stretch", height: 23 },
  cellOpen: { borderWidth: 1, borderStyle: "dashed", borderColor: "rgba(200,206,255,0.22)" },
  cellDone: { backgroundColor: "rgba(200,206,255,0.10)" },
  cellPreview: { borderStyle: "solid", borderColor: "rgba(246,211,107,0.35)", backgroundColor: "rgba(246,211,107,0.06)" },
  cellSuggested: { borderColor: "rgba(246,211,107,0.85)", boxShadow: "0 0 10px rgba(246,211,107,0.35)" },
  cellSelected: { backgroundColor: "#f6d36b", borderColor: "#f6d36b", borderStyle: "solid" },
  cellText: { color: "#f7f7fc", fontSize: 15, fontWeight: "900", fontVariant: ["tabular-nums"] },
  cellTextOpen: { color: "transparent" },
  cellTextPreview: { color: "#f6d36b" },
  cellTextZero: { color: "rgba(200,206,255,0.38)" },
  cellTextSelected: { color: "#1c1917" },
  bonus: { marginTop: 4, paddingHorizontal: 4, gap: 4 },
  bonusTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  bonusLabel: { color: "#a6a8c8", fontSize: 11, fontWeight: "800", letterSpacing: 0.8, textTransform: "uppercase" },
  bonusValue: { color: "#c8ceff", fontSize: 12, fontWeight: "800", fontVariant: ["tabular-nums"] },
  bonusValueOn: { color: "#86e3c4" },
  meter: { height: 5, borderRadius: 3, backgroundColor: "rgba(200,206,255,0.12)", overflow: "hidden" },
  meterFill: { height: 5, borderRadius: 3, backgroundColor: "#c8ceff" },
  meterFull: { backgroundColor: "#86e3c4" },
  extraFive: { alignSelf: "flex-end", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, backgroundColor: "rgba(246,211,107,0.16)" },
  extraFiveText: { color: "#f6d36b", fontSize: 11, fontWeight: "900" },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: "rgba(200,206,255,0.12)",
  },
  // Sits on the cell's top edge, so the box's name keeps its room.
  tag: { position: "absolute", top: -7, alignSelf: "center", paddingHorizontal: 4, borderRadius: 5, backgroundColor: "#f6d36b" },
  tagText: { color: "#1c1917", fontSize: 8, lineHeight: 11, fontWeight: "900", letterSpacing: 0.5, textTransform: "uppercase" },
  savedChip: { marginStart: "auto", marginEnd: 10, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, backgroundColor: "rgba(10,12,26,0.7)", borderWidth: 1, borderColor: "rgba(200,206,255,0.22)" },
  savedText: { color: "#c8ceff", fontSize: 11, fontWeight: "800" },
  totalLabel: { color: "#c8ceff", fontSize: 13, fontWeight: "900", letterSpacing: 1.2, textTransform: "uppercase", flexShrink: 1, marginEnd: 10 },
  totalValue: { color: "#f7f7fc", fontSize: 22, fontWeight: "900", fontVariant: ["tabular-nums"] },
});
