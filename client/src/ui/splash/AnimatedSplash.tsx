import { useEffect, useRef, useState } from "react";
import { Image, Platform, StyleSheet } from "react-native";
import Animated, {
  useAnimatedStyle,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  type SharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import * as SplashScreen from "expo-splash-screen";
import { t } from "@/i18n";
import { BAR, CANVAS, CAPTION_Y, DOTS, LAYERS, SPLASH_BG } from "./layout";
import {
  EXIT_MS,
  GRACE_MS,
  barFill,
  barOpacity,
  boyPose,
  captionPose,
  dicePose,
  exitPose,
  girlPose,
  ringPulse,
  titlePose,
  type Pose,
} from "./timeline";

// iOS would otherwise drop its launch screen at the first React frame, before the layers have loaded.
// Android hides its system splash natively and shows the same picture as the window background.
if (Platform.OS === "ios") void SplashScreen.preventAutoHideAsync();

const SOURCES = {
  girl: require("../../../assets/splash/girl.png"),
  boy: require("../../../assets/splash/boy.png"),
  dice: require("../../../assets/splash/dice.png"),
  title: require("../../../assets/splash/title.png"),
};
const LAYER_COUNT = Object.keys(SOURCES).length;

function poseStyle(pose: Pose) {
  "worklet";
  return {
    opacity: pose.opacity,
    transform: [
      { translateX: pose.x },
      { translateY: pose.y },
      { rotate: `${pose.rotate}deg` },
      { scaleX: pose.scaleX },
      { scaleY: pose.scaleY },
    ],
  };
}

type Props = {
  /** The app under the splash can be shown. */
  ready: boolean;
  /** The splash is not needed any more; unmount it. */
  onDone: () => void;
};

/**
 * Covers a slow start. An app that is ready within GRACE_MS goes straight from the native splash to
 * its first screen. Otherwise the native splash continues into an animation, which starts on the same
 * frame as the static image (assets/splash/static.png) and fades out once `ready` is true.
 */
export function AnimatedSplash({ ready, onDone }: Props) {
  const reducedMotion = useReducedMotion();
  // Until the animation starts, the splash stays see-through so the native image shows instead.
  const loaded = useSharedValue(false);
  const startedAt = useSharedValue(-1);
  const clock = useSharedValue(0);
  const motion = useSharedValue(0);
  const exitAt = useSharedValue(-1);
  const readyNow = useSharedValue(false);
  const finished = useSharedValue(false);
  const loadedCount = useRef(0);
  const [layersIn, setLayersIn] = useState(false);
  const [waited, setWaited] = useState(false);
  const decided = useRef(false);

  const onLayerLoad = () => {
    loadedCount.current += 1;
    if (loadedCount.current >= LAYER_COUNT) setLayersIn(true);
  };
  useEffect(() => {
    const grace = setTimeout(() => setWaited(true), GRACE_MS);
    // An image that never reports in must not hold the app behind the splash.
    const fallback = setTimeout(() => setLayersIn(true), 1500);
    return () => {
      clearTimeout(grace);
      clearTimeout(fallback);
    };
  }, []);

  useEffect(() => {
    readyNow.value = ready;
    if (decided.current) return;
    // Ready before the animation began: the app is drawn, so there is nothing to cover.
    const skip = ready;
    if (!skip && !(waited && layersIn)) return;
    decided.current = true;
    if (Platform.OS === "ios") SplashScreen.hide();
    if (skip) onDone();
    else loaded.value = true;
  }, [ready, waited, layersIn, readyNow, loaded, onDone]);

  useFrameCallback((frame) => {
    "worklet";
    if (finished.value || !loaded.value) return;
    const now = frame.timestamp;
    if (startedAt.value < 0) startedAt.value = now;
    const time = now - startedAt.value;
    clock.value = time;
    // With reduced motion the picture stays still and only the exit fade plays.
    motion.value = reducedMotion ? 0 : time;
    if (exitAt.value < 0 && readyNow.value) exitAt.value = time;
    if (exitAt.value >= 0 && time - exitAt.value >= EXIT_MS) {
      finished.value = true;
      scheduleOnRN(onDone);
    }
  });

  const rootStyle = useAnimatedStyle(() => ({
    backgroundColor: loaded.value ? SPLASH_BG : "transparent",
    opacity: exitPose(clock.value, exitAt.value).opacity,
  }));
  const canvasStyle = useAnimatedStyle(() => {
    const pose = exitPose(clock.value, exitAt.value);
    return { opacity: loaded.value ? 1 : 0, transform: [{ scale: pose.scaleX }] };
  });
  const girlStyle = useAnimatedStyle(() => poseStyle(girlPose(motion.value)));
  const boyStyle = useAnimatedStyle(() => poseStyle(boyPose(motion.value)));
  const diceStyle = useAnimatedStyle(() => poseStyle(dicePose(motion.value)));
  const titleStyle = useAnimatedStyle(() => poseStyle(titlePose(motion.value)));
  const captionStyle = useAnimatedStyle(() => poseStyle(captionPose(motion.value)));
  const barStyle = useAnimatedStyle(() => ({ opacity: barOpacity(motion.value) }));
  const fillStyle = useAnimatedStyle(() => ({
    width: (BAR.w - 2 * BAR.inset) * barFill(motion.value, exitAt.value),
  }));

  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.root, rootStyle]}>
      <Animated.View style={[styles.canvas, canvasStyle]}>
        <Layer name="girl" style={girlStyle} onLoad={onLayerLoad}>
          <Ring dot={DOTS.girl} time={motion} />
        </Layer>
        <Layer name="boy" style={boyStyle} onLoad={onLayerLoad}>
          <Ring dot={DOTS.boy} time={motion} />
        </Layer>
        <Layer name="dice" style={diceStyle} onLoad={onLayerLoad} />
        <Layer name="title" style={titleStyle} onLoad={onLayerLoad} />
        <Animated.View style={[styles.track, barStyle]}>
          <Animated.View style={[styles.fill, fillStyle]} />
        </Animated.View>
        <Animated.Text style={[styles.caption, captionStyle]} numberOfLines={1}>
          {t("splashTagline")}
        </Animated.Text>
      </Animated.View>
    </Animated.View>
  );
}

function Layer({
  name,
  style,
  onLoad,
  children,
}: {
  name: keyof typeof LAYERS;
  style: ReturnType<typeof useAnimatedStyle>;
  onLoad: () => void;
  children?: React.ReactNode;
}) {
  const box = LAYERS[name];
  return (
    <Animated.View
      style={[
        { position: "absolute", left: box.x, top: box.y, width: box.w, height: box.h, transformOrigin: [box.ox, box.oy, 0] },
        style,
      ]}
    >
      {/* Both sizes are needed: without them a bundled image takes its pixel size, not the box's. */}
      <Image source={SOURCES[name]} style={{ width: box.w, height: box.h }} onLoad={onLoad} fadeDuration={0} />
      {children}
    </Animated.View>
  );
}

function Ring({ dot, time }: { dot: (typeof DOTS)[keyof typeof DOTS]; time: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const ring = ringPulse(time.value, dot.start);
    return { opacity: ring.opacity, transform: [{ scale: ring.scale }] };
  });
  return (
    <Animated.View
      style={[
        {
          position: "absolute",
          left: dot.cx - dot.r,
          top: dot.cy - dot.r,
          width: dot.r * 2,
          height: dot.r * 2,
          borderRadius: dot.r,
          borderWidth: 1.5,
          borderColor: dot.color,
        },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  root: { alignItems: "center", justifyContent: "center", zIndex: 10 },
  canvas: { width: CANVAS.w, height: CANVAS.h },
  track: {
    position: "absolute",
    left: BAR.x,
    top: BAR.y,
    width: BAR.w,
    height: BAR.h,
    borderRadius: BAR.h / 2,
    backgroundColor: "#0d1225",
    borderWidth: 1,
    borderColor: "#1c2038",
  },
  fill: {
    position: "absolute",
    left: BAR.inset - 1,
    top: BAR.inset - 1,
    height: BAR.h - 2 * BAR.inset,
    borderRadius: (BAR.h - 2 * BAR.inset) / 2,
    backgroundColor: "#f0a26d",
    boxShadow: "0 0 10px rgba(240, 162, 109, 0.55)",
  },
  caption: {
    position: "absolute",
    left: 0,
    right: 0,
    top: CAPTION_Y - 9,
    textAlign: "center",
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 1.6,
    color: "#8f90a8",
  },
});
