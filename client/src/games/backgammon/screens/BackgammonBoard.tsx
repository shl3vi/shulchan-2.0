import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { Animated, Easing, Image, Pressable, StyleSheet, Text, View, type LayoutRectangle } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import Svg, { Defs, LinearGradient, Polygon, Stop } from "react-native-svg";
import { stepDice } from "@/games/backgammon/screens/diceSound";
import { checkers, seenMove, type Color, type Game, type Move } from "@/games/backgammon/model/board";
import { t, type MessageKey } from "@/i18n";

const STATUS: Record<string, MessageKey> = {
  roll: "bgMsgRoll",
  game: "bgMsgGame",
  gammon: "bgMsgGammon",
  backgammon: "bgMsgBackgammon",
  no_move: "bgMsgNoMove",
  tied: "bgMsgTied",
  offered: "bgMsgOffered",
  declined: "bgMsgDeclined",
};

function statusText(code: string) {
  const key = STATUS[code];
  return key ? t(key) : code;
}

const TOP = [13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24];
const BOTTOM = [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1];

/** Where each die can take the chosen checker: the app's lavender for one die, a soft mint for the other. */
const OPTION_COLORS = ["#a8b2ff", "#86e3c4"];

/** How long a checker takes to fly to its new point. */
const SLIDE_MS = 420;
/** Samples along a flight, enough for the arc to read as a curve and not a corner. */
const ARC_STEPS = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1];

/** Light-and-shadow overlays drawn by scripts/make-textures.mjs; the colors under them stay in the styles.
 * The files on disk are @2x: Metro picks the scale from the name, so they are required without it. */
const FELT = require("../../../../assets/images/textures/felt.png");
const WOOD = require("../../../../assets/images/textures/wood.png");

/** A tiled texture laid over its parent's background, under everything else in it. */
function Texture({ source, radius, opacity = 1 }: { source: number; radius: number; opacity?: number }) {
  return (
    <Image
      source={source}
      resizeMode="repeat"
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { width: "100%", height: "100%", borderRadius: radius, opacity }]}
    />
  );
}
/** The board's border width; laid-out positions include it, absolute positions do not. */
const BOARD_BORDER = 2;

type Where = number | "bar" | "off";
/** One checker sliding across the board. It is hidden from the stack it lands on until it arrives. */
type Flight = {
  id: number;
  color: Color;
  from: { x: number; y: number };
  to: { x: number; y: number };
  land: Where;
  fade: boolean;
  progress: Animated.Value;
};

/**
 * Sand and oxblood points, each lit at its base by the rail and falling darker toward the tip.
 * Sand rather than ivory, so the ivory checkers never sit on a point of their own color.
 */
const POINT_SHADES = {
  ivory: { base: "#cfab72", tip: "#9a7646", edge: "rgba(70,48,22,0.55)" },
  oxblood: { base: "#93303c", tip: "#5a1520", edge: "rgba(30,4,8,0.55)" },
};

function pointShade(point: number) {
  return point % 2 === 1 ? POINT_SHADES.oxblood : POINT_SHADES.ivory;
}

function Triangle({ point, up, side, length, tint }: { point: number; up: boolean; side: number; length: number; tint?: string }) {
  const shade = pointShade(point);
  const w = side * 2;
  const lift = 1.5;
  const id = `pt${point}`;
  const shape = up ? `0,${length} ${w},${length} ${w / 2},0` : `0,0 ${w},0 ${w / 2},${length}`;
  // The point's shadow on the felt, nudged down a little.
  const drop = up ? `0,${length + lift} ${w},${length + lift} ${w / 2},${lift}` : `0,${lift} ${w},${lift} ${w / 2},${length + lift}`;
  return (
    <Svg width={w} height={length + lift} style={up ? { marginBottom: -lift } : null}>
      <Defs>
        <LinearGradient id={id} x1="0" y1={up ? "1" : "0"} x2="0" y2={up ? "0" : "1"}>
          <Stop offset="0" stopColor={tint ?? shade.base} stopOpacity={tint ? 0.95 : 1} />
          <Stop offset="1" stopColor={tint ?? shade.tip} stopOpacity={tint ? 0.7 : 1} />
        </LinearGradient>
      </Defs>
      <Polygon points={drop} fill="rgba(0,0,0,0.28)" />
      <Polygon points={shape} fill={`url(#${id})`} stroke={tint ? "rgba(255,255,255,0.35)" : shade.edge} strokeWidth={0.75} />
    </Svg>
  );
}

const PIPS: Record<number, [number, number][]> = {
  1: [[1, 1]],
  2: [[0, 0], [2, 2]],
  3: [[0, 0], [1, 1], [2, 2]],
  4: [[0, 0], [0, 2], [2, 0], [2, 2]],
  5: [[0, 0], [0, 2], [1, 1], [2, 0], [2, 2]],
  6: [[0, 0], [1, 0], [2, 0], [0, 2], [1, 2], [2, 2]],
};

function PipDie({ value, size = 22, lift = 0 }: { value: number; size?: number; lift?: number }) {
  const face = ((value - 1) % 6) + 1;
  // Off the felt, the shadow falls further away and spreads.
  const shadow = lift > 0
    ? { boxShadow: `0 ${1 + lift * 7}px ${3 + lift * 8}px rgba(0,0,0,${0.5 - lift * 0.2}), inset 0 -1px 2px rgba(0,0,0,0.12)` }
    : null;
  return (
    <View style={[styles.die, { width: size, height: size, borderRadius: size * 0.18 }, shadow]}>
      {PIPS[face]?.map(([col, row], index) => (
        <View
          key={index}
          style={{
            position: "absolute",
            width: size * 0.18,
            height: size * 0.18,
            borderRadius: size,
            // Pips are drilled into the die: dark, with a shadow on their upper edge.
            backgroundColor: "#1c1917",
            backgroundImage: "radial-gradient(circle farthest-side at 50% 65%, #57534e 0%, #1c1917 70%, #0c0a09 100%)",
            boxShadow: `inset 0 ${size * 0.03}px ${size * 0.03}px rgba(0,0,0,0.7)`,
            left: size * (0.16 + col * 0.25),
            top: size * (0.16 + row * 0.25),
          }}
        />
      ))}
    </View>
  );
}

/**
 * A turned checker seen from above: a domed face lit from the top, a groove ring,
 * and a solid band under it for its edge, so a stack reads as checkers on top of each other.
 */
function Checker({
  color,
  size,
  overlap,
  up,
  lifted,
}: {
  color: Color;
  size: number;
  overlap: boolean;
  up?: boolean;
  /** Picked up: raised off the stack, with a gold glow and a longer shadow. */
  lifted?: boolean;
}) {
  const light = color === "white";
  const edge = Math.max(1, size * 0.08);
  // A rim that stands out from any point: dark walnut on the ivory checkers, brass on the ebony ones.
  const rim = Math.max(1.25, size * 0.07);
  const base = `0 ${edge}px 0 ${light ? "#5a4528" : "#000000"}`;
  return (
    <View
      style={[
        styles.checker,
        light ? styles.white : styles.black,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          marginTop: up ? 0 : overlap ? -size * 0.34 : 0,
          marginBottom: up && overlap ? -size * 0.34 : 0,
          borderWidth: rim,
          boxShadow: lifted
            ? `${base}, 0 ${edge * 4}px ${size * 0.4}px rgba(0,0,0,0.6), 0 0 ${size * 0.45}px rgba(246,211,107,0.85)`
            : `${base}, 0 ${edge * 1.6}px ${size * 0.18}px rgba(0,0,0,0.55)`,
          transform: lifted ? [{ translateY: -size * 0.12 }, { scale: 1.14 }] : undefined,
          zIndex: lifted ? 2 : undefined,
        },
      ]}
    >
      <View
        style={{
          position: "absolute",
          width: size * 0.62,
          height: size * 0.62,
          borderRadius: size,
          borderWidth: Math.max(0.75, size * 0.04),
          borderColor: light ? "rgba(120,96,62,0.35)" : "rgba(246,211,107,0.28)",
          boxShadow: light
            ? `inset 0 ${size * 0.03}px ${size * 0.05}px rgba(90,66,36,0.3)`
            : `inset 0 ${size * 0.03}px ${size * 0.05}px rgba(0,0,0,0.6)`,
        }}
      />
    </View>
  );
}

export function DiceCup({
  faces,
  rolling,
  prompt,
  onRoll,
  onDone,
}: {
  faces: number[];
  rolling: boolean;
  prompt: boolean;
  onRoll?: () => void;
  onDone: () => void;
}) {
  const done = useEffectEvent(() => onDone());
  const [glow] = useState(() => new Animated.Value(0.35));

  useEffect(() => {
    if (!prompt) {
      glow.setValue(0.35);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: 1, duration: 650, useNativeDriver: false }),
        Animated.timing(glow, { toValue: 0.25, duration: 650, useNativeDriver: false }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [prompt, glow]);
  const [tumbling, setTumbling] = useState(false);
  const [pose, setPose] = useState([
    { x: -9, y: -2, rot: -8, face: 1, lift: 0 },
    { x: 9, y: 6, rot: 12, face: 1, lift: 0 },
  ]);
  // A little pop when the dice come to rest, so the result lands with a beat.
  const [pop] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!rolling) return;
    const dice = [
      { x: -4, y: -30, vx: 40, vy: 150, rot: 20, vrot: 900 },
      { x: 6, y: -38, vx: -30, vy: 170, rot: -30, vrot: -1100 },
    ];
    let last = Date.now();
    const started = last;
    let first = true;
    const timer = setInterval(() => {
      // Set from the first frame, not the effect body: the cup keeps tumbling even if `rolling` ends early.
      if (first) setTumbling(true);
      first = false;
      const now = Date.now();
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      const age = now - started;
      stepDice(dice, 14, dt);
      if (age > 1100) {
        dice.forEach((die) => {
          die.vx *= 0.8;
          die.vy *= 0.8;
          die.vrot *= 0.8;
        });
      }
      setPose(
        dice.map((die, index) => ({
          x: die.x,
          y: die.y,
          rot: die.rot,
          face: age > 1100 ? faces[index] ?? 1 : 1 + (Math.floor(Math.abs(die.rot) / 50) % 6),
          // Each die bounces a few times, lower each time, slightly out of step with the other.
          lift: age > 1100 ? 0 : Math.abs(Math.sin((age / 1100) * Math.PI * 3.5 + index * 0.9)) * Math.pow(1 - age / 1100, 1.5),
        })),
      );
      if (age > 1450) {
        clearInterval(timer);
        setTumbling(false);
        setPose([
          { x: -9, y: -2, rot: 0, face: faces[0] ?? 1, lift: 0 },
          { x: 9, y: 6, rot: 0, face: faces[1] ?? 1, lift: 0 },
        ]);
        pop.setValue(1);
        Animated.spring(pop, { toValue: 0, friction: 4, tension: 160, useNativeDriver: true }).start();
        done();
      }
    }, 16);
    return () => clearInterval(timer);
  }, [rolling, faces, pop]);

  // The opening rolls one die each: the first one waits alone in the middle of the cup.
  const shown = (tumbling || rolling ? pose : faces.length === 1 ? [
    { x: 0, y: 0, rot: 0, face: faces[0] ?? 1, lift: 0 },
  ] : [
    { x: -9, y: -2, rot: 0, face: faces[0] ?? 1, lift: 0 },
    { x: 9, y: 6, rot: 0, face: faces[1] ?? 1, lift: 0 },
  ]).slice(0, faces.length);

  const rimColor = glow.interpolate({
    inputRange: [0.25, 1],
    outputRange: ["#8a6233", "#ffe7a3"],
  });

  return (
    <Pressable style={styles.cupWrap} disabled={!onRoll} onPress={onRoll}>
      <Animated.View style={[styles.cupRim, prompt ? { borderColor: rimColor } : null]}>
        <View style={styles.cupWell}>
          {faces.length === 0 ? null : (
            <Animated.View style={[styles.cupDice, { transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [1, 1.22] }) }] }]}>
              {shown.map((die, index) => (
                <View
                  key={index}
                  style={[
                    styles.cupDie,
                    {
                      transform: [
                        { translateX: die.x },
                        // In the air a die is nearer the eye: a touch higher and bigger.
                        { translateY: die.y - die.lift * 4 },
                        { rotate: `${die.rot}deg` },
                        { scale: 1 + die.lift * 0.3 },
                        { scaleX: 0.82 + 0.18 * Math.abs(Math.cos((die.rot * Math.PI) / 180)) },
                      ],
                    },
                  ]}
                >
                  <PipDie value={die.face} lift={die.lift} />
                </View>
              ))}
            </Animated.View>
          )}
        </View>
      </Animated.View>
      {prompt && !tumbling ? (
        // Below the cup, so the dice already in it stay in view: the first player's opening roll, or the last turn's.
        <View pointerEvents="none" style={styles.rollHint}>
          <Animated.View
            style={{
              opacity: glow.interpolate({ inputRange: [0.25, 1], outputRange: [0.55, 1] }),
              transform: [{ translateY: glow.interpolate({ inputRange: [0.25, 1], outputRange: [2, -2] }) }],
            }}
          >
            <Ionicons name="chevron-up" size={16} color="#f6d36b" style={styles.rollArrow} />
          </Animated.View>
          <Text style={styles.rollPrompt} numberOfLines={1}>{t("tapToRoll")}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const CONFETTI_COLORS = ["#f6d36b", "#fff4d6", "#b23a48", "#86e3c4", "#a8b2ff", "#e8c070"];
const CONFETTI_PIECES = 44;

/** A burst of paper from the middle of the board that tumbles and falls past its edges. */
function Confetti({ width, height }: { width: number; height: number }) {
  const [pieces] = useState(() =>
    Array.from({ length: CONFETTI_PIECES }, (_, index) => {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.1;
      const speed = 0.55 + Math.random() * 0.6;
      return {
        color: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
        w: 5 + Math.random() * 4,
        h: 8 + Math.random() * 6,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        spin: (Math.random() < 0.5 ? -1 : 1) * (360 + Math.random() * 720),
        flips: 2 + Math.floor(Math.random() * 4),
        delay: Math.random() * 450,
        duration: 1900 + Math.random() * 1100,
        progress: new Animated.Value(0),
      };
    }),
  );

  useEffect(() => {
    const burst = Animated.parallel(
      pieces.map((piece) =>
        Animated.timing(piece.progress, { toValue: 1, delay: piece.delay, duration: piece.duration, easing: Easing.linear, useNativeDriver: true })),
    );
    burst.start();
    return () => burst.stop();
  }, [pieces]);

  const reach = Math.max(width, height);
  const startX = width / 2;
  const startY = height * 0.45;
  const steps = [0, 0.1, 0.2, 0.3, 0.45, 0.6, 0.8, 1];
  return (
    <View pointerEvents="none" style={styles.confetti}>
      {pieces.map((piece, index) => (
        <Animated.View
          key={index}
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: piece.w,
            height: piece.h,
            borderRadius: 1.5,
            backgroundColor: piece.color,
            opacity: piece.progress.interpolate({ inputRange: [0, 0.02, 0.75, 1], outputRange: [0, 1, 1, 0] }),
            transform: [
              { perspective: 400 },
              // Thrown out fast, slowed by the air, then pulled down: x eases out, y follows a parabola.
              { translateX: piece.progress.interpolate({ inputRange: steps, outputRange: steps.map((t) => startX + piece.vx * reach * (1 - Math.pow(1 - t, 2)) * 0.6) }) },
              { translateY: piece.progress.interpolate({ inputRange: steps, outputRange: steps.map((t) => startY + piece.vy * reach * t * 1.2 + reach * 2.4 * t * t) }) },
              { rotate: piece.progress.interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${piece.spin}deg`] }) },
              // Turning over and over, so each piece flashes as it catches the light.
              { rotateX: piece.progress.interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${piece.flips * 360}deg`] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}

/** Where a checker can land: a ring that breathes in the die's color. */
function TargetRing({ size, color, pulse, up, overlap }: { size: number; color: string; pulse: Animated.Value; up: boolean; overlap: boolean }) {
  return (
    <Animated.View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        // A light edge and a glow in the die's color, so it shows on the tinted point under it.
        borderWidth: Math.max(1.5, size * 0.1),
        borderColor: "rgba(255,250,235,0.9)",
        backgroundColor: `${color}66`,
        boxShadow: `0 0 ${size * 0.45}px ${color}, inset 0 0 ${size * 0.2}px rgba(0,0,0,0.35)`,
        marginTop: up || !overlap ? 0 : -size * 0.34,
        marginBottom: up && overlap ? -size * 0.34 : 0,
        opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] }),
        transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1.04] }) }],
      }}
    />
  );
}

/** Where a checker came down: a ring that spreads and fades. */
type Ripple = { id: number; x: number; y: number; progress: Animated.Value };

export function BackgammonBoard({
  game,
  perspective,
  selected,
  enabled,
  legal,
  onSelect,
  onMove,
  onAgain,
  bare,
  onShare,
  onLand,
}: {
  game: Game;
  perspective?: Color | null;
  selected: number | "bar" | null;
  enabled: boolean;
  /** The moves the player may make now, from the game model. The board only draws them. */
  legal: Move[];
  onSelect: (from: number | "bar" | null) => void;
  onMove: (move: Move) => void;
  onAgain?: () => void;
  bare?: boolean;
  onShare?: () => void;
  /** Called when a checker lands: "hit" when it sent the other player's checker to the bar. */
  onLand?: (kind: "place" | "hit") => void;
}) {
  const [boardW, setBoardW] = useState(360);
  const [boardH, setBoardH] = useState(320);
  const pointW = Math.max(16, (boardW - 40) / 12);
  const side = pointW / 2 - 1;
  const length = Math.min(150, Math.max(88, side * 6));
  const checker = Math.max(12, Math.min(side * 1.45, 24));
  const moves = enabled ? legal : [];
  const targets = selected == null ? [] : moves.filter((move) => move.from === selected);
  const optionDice = [...new Set(targets.map((move) => move.die))];

  // Where each point and the bar are, so a moving checker knows where to start and stop.
  const halves = useRef({ top: 0, bottom: 0 });
  const spots = useRef(new Map<number | "bar", LayoutRectangle & { up: boolean }>());
  const shownGame = useRef(game);
  const flightId = useRef(0);
  const [flights, setFlights] = useState<Flight[]>([]);
  const [ripples, setRipples] = useState<Ripple[]>([]);
  const landed = useEffectEvent((kind: "place" | "hit") => onLand?.(kind));

  // The landing spots breathe while a checker is picked up.
  const [pulse] = useState(() => new Animated.Value(0));
  const pulsing = targets.length > 0;
  useEffect(() => {
    if (!pulsing) return;
    pulse.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 560, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 560, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulsing, pulse]);

  function ripple(at: { x: number; y: number }) {
    const next: Ripple = { id: (flightId.current += 1), x: at.x, y: at.y, progress: new Animated.Value(0) };
    setRipples((current) => [...current, next]);
    Animated.timing(next.progress, { toValue: 1, duration: 460, easing: Easing.out(Easing.quad), useNativeDriver: true }).start(() => {
      setRipples((current) => current.filter((item) => item.id !== next.id));
    });
  }

  function slot(where: number | "bar", index: number, color: Color) {
    const spot = spots.current.get(where);
    if (!spot) return null;
    const half = spot.up ? halves.current.bottom : halves.current.top;
    const x = spot.x + spot.width / 2 - checker / 2 - BOARD_BORDER;
    if (where === "bar") {
      // The far color's bar stack sits in the upper part of the bar, the near color's below it.
      const far = (perspective === "black" ? "white" : "black") === color;
      return { x, y: half + spot.y + spot.height / 2 + (far ? -checker * 1.1 : checker * 0.1) - BOARD_BORDER };
    }
    const step = Math.min(index, 4) * checker * 0.66;
    const y = spot.up ? spot.y + spot.height - checker - step : spot.y + step;
    return { x, y: half + y - BOARD_BORDER };
  }

  // Before the new board is painted, start a slide for the one checker that moved.
  useLayoutEffect(() => {
    const prev = shownGame.current;
    shownGame.current = game;
    if (prev === game) return;
    // Anything but a single move (a new game, several moves at once) just shows the new board.
    const moved = seenMove(prev, game);
    if (!moved) {
      setFlights([]);
      return;
    }
    const fromIndex = moved.from === "bar" ? 0 : checkers(prev, moved.from, moved.color) - 1;
    const start = slot(moved.from, fromIndex, moved.color);
    let end: { x: number; y: number } | null;
    if (moved.to === "off") {
      // Bearing off: slide past the last home point, off the edge of the board, and fade out.
      // That point is on the right of its row, or on the left when the board is turned for black.
      const home = moved.color === "white" ? 1 : 24;
      const last = slot(home, 0, moved.color);
      const spot = spots.current.get(home);
      const outward = perspective === "black" ? -1 : 1;
      end = last && spot ? { x: last.x + outward * spot.width * 1.2, y: last.y } : null;
    } else {
      end = slot(moved.to, checkers(game, moved.to, moved.color) - 1, moved.color);
    }
    if (bare || !start || !end) {
      setFlights([]);
      landed(moved.hit ? "hit" : "place");
      return;
    }
    const next: Flight[] = [{
      id: (flightId.current += 1),
      color: moved.color,
      from: start,
      to: end,
      land: moved.to,
      fade: moved.to === "off",
      progress: new Animated.Value(0),
    }];
    if (moved.hit && moved.to !== "off") {
      const other = moved.color === "white" ? "black" : "white";
      const hitEnd = slot("bar", 0, other);
      if (hitEnd) {
        next.push({ id: (flightId.current += 1), color: other, from: end, to: hitEnd, land: "bar", fade: false, progress: new Animated.Value(0) });
      }
    }
    setFlights(next);
    const ids = new Set(next.map((flight) => flight.id));
    Animated.parallel(
      next.map((flight) =>
        Animated.timing(flight.progress, { toValue: 1, duration: SLIDE_MS, easing: Easing.out(Easing.cubic), useNativeDriver: true })),
    ).start(({ finished }) => {
      setFlights((current) => current.filter((flight) => !ids.has(flight.id)));
      if (finished) next.filter((flight) => !flight.fade).forEach((flight) => ripple(flight.to));
      landed(moved.hit ? "hit" : "place");
    });
    // Positions are read from refs at the moment of the move, so only a new board starts a slide.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game]);

  /** Checkers still in flight to this spot, so its stack shows them only once they land. */
  function arriving(where: Where, color: Color) {
    return flights.filter((flight) => flight.land === where && flight.color === color).length;
  }

  function optionColor(die: number) {
    return OPTION_COLORS[Math.max(0, optionDice.indexOf(die))] ?? OPTION_COLORS[0];
  }

  function pressPoint(point: number) {
    if (!enabled) return;
    const offFromHere = targets.find((move) => move.from === point && move.to === "off");
    if (selected === point) {
      if (offFromHere) onMove(offFromHere);
      else onSelect(null);
      return;
    }
    const landing = targets.find((move) => move.to === point);
    if (landing) {
      onMove(landing);
      return;
    }
    if (checkers(game, point, game.turn) > 0 && moves.some((move) => move.from === point)) onSelect(point);
  }

  function barStack(color: Color, total: number) {
    const count = total - arriving("bar", color);
    if (count <= 0) return null;
    const size = Math.min(checker, 14);
    const shown = Math.min(count, 4);
    const lifted = selected === "bar" && color === game.turn;
    return (
      <View style={styles.barStack}>
        {Array.from({ length: shown }, (_, index) => (
          <Checker key={index} color={color} size={size} overlap={index > 0} lifted={lifted && index === shown - 1} />
        ))}
      </View>
    );
  }

  function stack(point: number, up: boolean) {
    const white = checkers(game, point, "white");
    const black = checkers(game, point, "black");
    const color: Color | null = white > 0 ? "white" : black > 0 ? "black" : null;
    const count = white + black - (color ? arriving(point, color) : 0);
    const shown = Math.min(count, 5);
    const chosen = selected === point;
    const landing = targets.find((move) => move.to === point);
    const tint = chosen ? "#f6d36b" : landing ? optionColor(landing.die) : undefined;
    return (
      <Pressable
        key={point}
        style={[styles.point, chosen && styles.chosen]}
        onPress={() => pressPoint(point)}
        onLayout={(event) => spots.current.set(point, { ...event.nativeEvent.layout, up })}
      >
        <View style={up ? styles.triUp : styles.triDown} pointerEvents="none">
          <Triangle point={point} up={up} side={side} length={length} tint={tint} />
        </View>
        <View style={[styles.stack, up ? styles.stackUp : styles.stackDown, up ? styles.stackGrowUp : null]} pointerEvents="none">
          {bare
            ? null
            : Array.from({ length: shown }, (_, index) => (
                <Checker key={index} color={color ?? "white"} size={checker} overlap={index > 0} up={up} lifted={chosen && index === shown - 1} />
              ))}
          {landing && shown < 5 ? <TargetRing size={checker} color={optionColor(landing.die)} pulse={pulse} up={up} overlap={!bare && shown > 0} /> : null}
          {bare || count <= 5 ? null : <Text style={styles.count}>{count}</Text>}
          {landing ? <Text style={[styles.optionBadge, { color: optionColor(landing.die) }]}>{landing.die}</Text> : null}
        </View>
      </Pressable>
    );
  }

  const barHot = enabled && (selected === "bar" || (game.bar[game.turn] > 0 && moves.some((move) => move.from === "bar")));
  // Black sits opposite white, so a half-turn puts their home (19–24) on the near side.
  const flipped = perspective === "black";
  const topPoints = flipped ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] : TOP;
  const bottomPoints = flipped ? [24, 23, 22, 21, 20, 19, 18, 17, 16, 15, 14, 13] : BOTTOM;
  const farBar: Color = flipped ? "white" : "black";
  const nearBar: Color = flipped ? "black" : "white";

  return (
    <View style={styles.frame}>
    <View style={styles.case}>
    <Texture source={WOOD} radius={15} />
    <View
      style={styles.board}
      onLayout={(event) => {
        setBoardW(event.nativeEvent.layout.width);
        setBoardH(event.nativeEvent.layout.height);
      }}
    >
      <Texture source={FELT} radius={8} />
      <View style={[styles.half, { minHeight: length + 8 }]} onLayout={(event) => { halves.current.top = event.nativeEvent.layout.y; }}>
        {topPoints.slice(0, 6).map((point) => stack(point, false))}
        <Pressable
          style={[styles.bar, styles.barCenter, barHot && selected === "bar" && styles.chosen]}
          onLayout={(event) => spots.current.set("bar", { ...event.nativeEvent.layout, up: false })}
          onPress={() => {
            if (selected === "bar") {
              onSelect(null);
              return;
            }
            if (game.bar[game.turn] > 0 && moves.some((move) => move.from === "bar")) onSelect("bar");
          }}
        >
          {bare ? null : barStack(farBar, game.bar[farBar])}
          {bare ? null : barStack(nearBar, game.bar[nearBar])}
        </Pressable>
        {topPoints.slice(6).map((point) => stack(point, false))}
      </View>
      {bare ? (
        <View style={styles.invite}>
          <Pressable style={styles.share} onPress={onShare}>
            <Text style={styles.shareText}>{t("shareTable")}</Text>
          </Pressable>
          <Text style={styles.caption}>{t("bgWaiting")}</Text>
        </View>
      ) : null}
      <View style={[styles.half, { minHeight: length + 8 }]} onLayout={(event) => { halves.current.bottom = event.nativeEvent.layout.y; }}>
        {bottomPoints.slice(0, 6).map((point) => stack(point, true))}
        <View style={styles.bar} />
        {bottomPoints.slice(6).map((point) => stack(point, true))}
      </View>
      {flights.map((flight) => {
        // Higher arcs for longer trips, so a hop to the next point stays low.
        const lift = Math.min(38, 10 + Math.hypot(flight.to.x - flight.from.x, flight.to.y - flight.from.y) * 0.22);
        const high = ARC_STEPS.map((step) => 4 * step * (1 - step));
        const fade = ARC_STEPS.map((step) => (flight.fade ? Math.min(1, Math.max(0, (1 - step) / 0.4)) : 1));
        const along = (from: number, to: number, drop = 0) => ARC_STEPS.map((step, index) => from + (to - from) * step - drop * high[index]);
        return [
          // Its shadow stays on the felt, falling behind and fading as the checker rises.
          <Animated.View
            key={`${flight.id}-shadow`}
            pointerEvents="none"
            style={[
              styles.flight,
              styles.flightShadow,
              {
                width: checker,
                height: checker,
                borderRadius: checker / 2,
                opacity: flight.progress.interpolate({ inputRange: ARC_STEPS, outputRange: high.map((h, index) => (0.5 - h * 0.3) * fade[index]) }),
                transform: [
                  { translateX: flight.progress.interpolate({ inputRange: ARC_STEPS, outputRange: along(flight.from.x, flight.to.x).map((x, index) => x + high[index] * lift * 0.25) }) },
                  { translateY: flight.progress.interpolate({ inputRange: ARC_STEPS, outputRange: along(flight.from.y + checker * 0.12, flight.to.y + checker * 0.12) }) },
                  { scale: flight.progress.interpolate({ inputRange: ARC_STEPS, outputRange: high.map((h) => 1 - h * 0.2) }) },
                ],
              },
            ]}
          />,
          <Animated.View
            key={flight.id}
            pointerEvents="none"
            style={[
              styles.flight,
              {
                opacity: flight.fade ? flight.progress.interpolate({ inputRange: ARC_STEPS, outputRange: fade }) : 1,
                transform: [
                  { translateX: flight.progress.interpolate({ inputRange: ARC_STEPS, outputRange: along(flight.from.x, flight.to.x) }) },
                  // Picked up, carried over the board in an arc, and put down.
                  { translateY: flight.progress.interpolate({ inputRange: ARC_STEPS, outputRange: along(flight.from.y, flight.to.y, lift) }) },
                  { scale: flight.progress.interpolate({ inputRange: ARC_STEPS, outputRange: high.map((h) => 1 + h * 0.22) }) },
                ],
              },
            ]}
          >
            <Checker color={flight.color} size={checker} overlap={false} up />
          </Animated.View>,
        ];
      })}
      {ripples.map((item) => (
        <Animated.View
          key={item.id}
          pointerEvents="none"
          style={[
            styles.flight,
            styles.ripple,
            {
              width: checker,
              height: checker,
              borderRadius: checker / 2,
              opacity: item.progress.interpolate({ inputRange: [0, 1], outputRange: [0.75, 0] }),
              transform: [
                { translateX: item.x },
                { translateY: item.y },
                { scale: item.progress.interpolate({ inputRange: [0, 1], outputRange: [1, 1.9] }) },
              ],
            },
          ]}
        />
      ))}
      {!bare && game.phase === "over" && game.winner != null ? <Confetti key={`${game.winner}-${game.rolls ?? 0}`} width={boardW} height={boardH} /> : null}
      {onAgain ? (
        <Pressable style={styles.again} onPress={onAgain}>
          <Text style={styles.againText}>{t("bgAgain")}</Text>
        </Pressable>
      ) : null}
    </View>
    </View>
    {!bare && game.message && !game.winner ? <Text style={styles.caption}>{statusText(game.message)}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // A little room at the sides so the case's corners and shadow show.
  frame: { width: "100%", maxWidth: 520, alignSelf: "center", gap: 10, paddingHorizontal: 6 },
  // A walnut case lit from above, with its shadow on the floor.
  case: {
    alignSelf: "center",
    width: "100%",
    borderRadius: 16,
    padding: 9,
    backgroundColor: "#3a2216",
    backgroundImage: "linear-gradient(180deg, #6a4329 0%, #4a2d1c 38%, #331d12 72%, #22130b 100%)",
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.65)",
    boxShadow:
      "0 3px 4px rgba(0,0,0,0.6), 0 18px 34px rgba(0,0,0,0.6), inset 0 2px 2px rgba(255,222,180,0.22), inset 0 -3px 5px rgba(0,0,0,0.55)",
  },
  // The playing field: the same lamp-lit felt as the poker table, in a brass-edged well.
  board: {
    alignSelf: "center",
    width: "100%",
    backgroundColor: "#0f5f35",
    backgroundImage: "radial-gradient(ellipse farthest-side at 50% 48%, #1d8a4e 0%, #16753f 40%, #0e5a31 78%, #0a4527 100%)",
    borderRadius: 10,
    borderWidth: BOARD_BORDER,
    borderColor: "#9a7442",
    padding: 6,
    gap: 4,
    boxShadow: "inset 0 5px 12px rgba(0,0,0,0.55), inset 0 0 3px rgba(0,0,0,0.6)",
  },
  half: { flexDirection: "row", alignItems: "stretch" },
  point: { flex: 1, alignItems: "center", justifyContent: "center" },
  triDown: { position: "absolute", top: 0 },
  triUp: { position: "absolute", bottom: 0 },
  stack: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  stackUp: { bottom: 0 },
  stackDown: { top: 0 },
  stackGrowUp: { flexDirection: "column-reverse" },
  checker: { borderWidth: 1, alignItems: "center", justifyContent: "center" },
  white: {
    backgroundColor: "#f5f0e6",
    backgroundImage: "radial-gradient(circle farthest-side at 50% 30%, #ffffff 0%, #f4ecdc 55%, #d9cbb0 100%)",
    borderColor: "#6b5233",
  },
  black: {
    backgroundColor: "#1c1917",
    backgroundImage: "radial-gradient(circle farthest-side at 50% 30%, #57524d 0%, #26221f 55%, #0f0d0c 100%)",
    borderColor: "#c9a35a",
  },
  count: { color: "#f6d36b", fontSize: 10, fontWeight: "900" },
  barCenter: { justifyContent: "center", gap: 2 },
  bar: {
    width: 16,
    marginHorizontal: 5,
    borderRadius: 4,
    // A rounded wooden divider, lit along its middle.
    backgroundColor: "#3f2412",
    backgroundImage: "linear-gradient(90deg, #24140b 0%, #5c3a22 48%, #6b4529 54%, #2a170d 100%)",
    boxShadow: "0 0 4px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,222,180,0.18)",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 2,
  },
  cupWrap: { width: 78, height: 78, alignItems: "center", justifyContent: "center" },
  cupRim: {
    width: 74,
    height: 74,
    borderRadius: 37,
    // A walnut cup with a brass lip, lit from above like the case.
    backgroundColor: "#4a2d1c",
    backgroundImage: "linear-gradient(180deg, #74492c 0%, #4a2d1c 50%, #2a170d 100%)",
    borderWidth: 3,
    borderColor: "#a57d48",
    alignItems: "center",
    justifyContent: "center",
    boxShadow: "0 2px 3px rgba(0,0,0,0.55), 0 10px 18px rgba(0,0,0,0.55), inset 0 1px 1px rgba(255,230,190,0.3)",
  },
  // Between the cup and the camera and mic buttons. The sides reach the screen's edge and no further.
  rollHint: { position: "absolute", top: 77, left: -10, right: -10, alignItems: "center" },
  rollArrow: { height: 10, lineHeight: 10 },
  rollPrompt: { color: "#f6d36b", fontSize: 13, fontWeight: "800", textAlign: "center", lineHeight: 16 },
  barStack: { alignItems: "center" },
  cupWell: {
    width: 52,
    height: 52,
    borderRadius: 26,
    // Felt-lined, deep: dark at the walls, a little light at the bottom.
    backgroundColor: "#0b3a21",
    backgroundImage: "radial-gradient(circle farthest-side at 50% 60%, #145c35 0%, #0c4126 60%, #06220f 100%)",
    boxShadow: "inset 0 4px 8px rgba(0,0,0,0.75)",
    alignItems: "center",
    justifyContent: "center",
  },
  cupDie: { position: "absolute" },
  die: {
    width: 22,
    height: 22,
    borderRadius: 4,
    // Ivory, lit from above, with a contact shadow and a soft one.
    backgroundColor: "#fafaf9",
    backgroundImage: "linear-gradient(160deg, #ffffff 0%, #f6f1e7 55%, #e4dccb 100%)",
    boxShadow: "0 1px 1px rgba(0,0,0,0.45), 0 3px 6px rgba(0,0,0,0.45), inset 0 -1px 2px rgba(0,0,0,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  dieDim: { opacity: 0.45 },
  dieText: { color: "#1c1917", fontWeight: "900", fontSize: 13 },
  barCount: { color: "#f6d36b", fontSize: 11, fontWeight: "800" },
  tray: {
    width: 22,
    marginLeft: 4,
    borderRadius: 4,
    backgroundColor: "#3f2412",
    alignItems: "center",
    justifyContent: "center",
  },
  trayCount: { color: "#fafaf9", fontSize: 11, fontWeight: "800" },
  invite: { alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 6 },
  share: {
    backgroundColor: "#f6d36b",
    backgroundImage: "linear-gradient(180deg, #f8e3ae 0%, #e8c070 100%)",
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 8,
    boxShadow: "0 2px 5px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.55)",
  },
  shareText: { color: "#1c1917", fontWeight: "900" },
  hitRail: {
    minHeight: 36,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 8,
    paddingVertical: 4,
    gap: 8,
  },
  hitSide: { flex: 1, alignItems: "center", justifyContent: "center" },
  hitRow: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 2 },
  cubeRail: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  cubeLabel: { color: "#f6d36b", fontSize: 11, fontWeight: "700" },
  cubeValue: {
    minWidth: 28,
    textAlign: "center",
    color: "#1c1917",
    backgroundColor: "#f6d36b",
    borderRadius: 4,
    overflow: "hidden",
    fontWeight: "900",
    paddingHorizontal: 6,
  },
  pips: { color: "#f6d36b", fontSize: 11, fontWeight: "700" },
  chosen: { backgroundColor: "rgba(246,211,107,0.14)", borderRadius: 8 },
  optionBadge: {
    marginTop: 2,
    minWidth: 16,
    textAlign: "center",
    fontSize: 11,
    fontWeight: "900",
    backgroundColor: "#1c1917",
    borderRadius: 8,
    overflow: "hidden",
    paddingHorizontal: 3,
  },
  caption: { color: "#f6d36b", textAlign: "center", fontWeight: "800", marginHorizontal: 8 },
  again: {
    position: "absolute",
    alignSelf: "center",
    bottom: 16,
    backgroundColor: "#f6d36b",
    backgroundImage: "linear-gradient(180deg, #f8e3ae 0%, #e8c070 100%)",
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 8,
    boxShadow: "0 2px 5px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.55)",
  },
  againText: { color: "#1c1917", fontWeight: "900" },
  hidden: { height: 0, opacity: 0 },
  flight: { position: "absolute", left: 0, top: 0, zIndex: 10, elevation: 10 },
  flightShadow: { zIndex: 9, elevation: 9, backgroundColor: "rgba(0,0,0,0.55)", boxShadow: "0 0 6px rgba(0,0,0,0.5)" },
  ripple: { borderWidth: 2, borderColor: "rgba(255,240,205,0.9)" },
  confetti: { position: "absolute", left: 0, top: 0, right: 0, bottom: 0, zIndex: 20, elevation: 20 },
  cupDice: { position: "absolute", width: 52, height: 52, alignItems: "center", justifyContent: "center" },
});
