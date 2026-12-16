import { useEffect, useState } from "react";
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useReducedMotion } from "react-native-reanimated";
import { t } from "@/i18n";

/** One round of the shine and the ring, with a rest at the end of it. */
const ROUND_MS = 3200;

/** On the web a loop that asks for the native driver plays one round and stops. */
const NATIVE = Platform.OS !== "web";

/**
 * The gold "Invite a friend" button a new table opens with. It pops in, then a light crosses it and a ring spreads
 * from it every few seconds, so it isn't missed. With reduced motion it stays still.
 */
export function InviteButton({ onPress }: { onPress?: () => void }) {
  const still = useReducedMotion();
  const [pop] = useState(() => new Animated.Value(still ? 1 : 0.2));
  const [round] = useState(() => new Animated.Value(0));
  const [width, setWidth] = useState(0);

  useEffect(() => {
    if (still) {
      pop.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.timing(round, { toValue: 1, duration: ROUND_MS, easing: Easing.linear, useNativeDriver: NATIVE }),
    );
    const enter = Animated.spring(pop, { toValue: 1, friction: 4, tension: 70, useNativeDriver: NATIVE });
    enter.start(({ finished }) => {
      if (finished) loop.start();
    });
    return () => {
      enter.stop();
      loop.stop();
      round.setValue(0);
    };
  }, [still, pop, round]);

  const reach = width / 2 + 40;
  return (
    <Pressable accessibilityRole="button" onPress={onPress}>
      <Animated.View style={{ transform: [{ scale: pop }] }} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.ring,
            {
              opacity: round.interpolate({ inputRange: [0, 0.02, 0.4, 1], outputRange: [0, 0.9, 0, 0] }),
              transform: [
                { scaleX: round.interpolate({ inputRange: [0, 0.4, 1], outputRange: [1, 1.16, 1.16] }) },
                { scaleY: round.interpolate({ inputRange: [0, 0.4, 1], outputRange: [1, 1.5, 1.5] }) },
              ],
            },
          ]}
        />
        <View style={styles.face}>
          {/* The light starts and ends outside the button, which hides it there. Centred, so it works right to left too. It is drawn
              first, so it passes behind the words. */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.shine,
              { transform: [{ translateX: round.interpolate({ inputRange: [0, 0.35, 1], outputRange: [-reach, reach, reach] }) }] },
            ]}
          >
            {width > 0 && !still ? <View style={styles.beam} /> : null}
          </Animated.View>
          <Ionicons name="person-add" size={18} color="#1c1917" />
          <Text style={styles.label} numberOfLines={1}>{t("inviteFriend")}</Text>
        </View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  ring: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, borderRadius: 23, borderWidth: 3, borderColor: "#f6d36b" },
  face: {
    height: 46,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 20,
    borderRadius: 23,
    overflow: "hidden",
    backgroundColor: "#f6d36b",
    backgroundImage: "linear-gradient(180deg, #f8e3ae 0%, #e8c070 100%)",
    boxShadow: "0 2px 5px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.55)",
  },
  label: { color: "#1c1917", fontSize: 17, fontWeight: "900" },
  shine: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center" },
  beam: { width: 34, height: "100%", backgroundColor: "rgba(255,255,255,0.65)", transform: [{ skewX: "-20deg" }] },
});
