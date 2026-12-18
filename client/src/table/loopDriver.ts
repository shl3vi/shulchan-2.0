import { Platform } from "react-native";

/**
 * `useNativeDriver` for an Animated.loop around a single timing or spring. On the web such a loop that asks for the
 * native driver plays one round and stops, so there it runs on JavaScript. A loop around Animated.sequence or
 * Animated.parallel always runs on JavaScript and doesn't need this.
 */
export const LOOP_NATIVE_DRIVER = Platform.OS !== "web";
