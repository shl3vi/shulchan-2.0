import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ScrollViewInstance, type ViewInstance } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { StatusBar } from "expo-status-bar";
import { useFocusEffect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useKeyboardInset } from "@/game/useKeyboardInset";
import { isRtl, t } from "@/i18n";

type Props = {
  title: string;
  /** A step back inside the page (from a game's options to the game list). Without it, back leaves the page. */
  onBack?: () => void;
  /** Pinned under the scrolling content, and lifted above the keyboard. */
  footer?: ReactNode;
  /** Drawn over the whole page, last: a bottom sheet. */
  overlay?: ReactNode;
  children: ReactNode;
};

/**
 * A page the home screen slides to, like the Settings pages: a back arrow and a small title,
 * the form scrolling under them, and its main button pinned at the bottom.
 */
export function LobbyPage({ title, onBack, footer, overlay, children }: Props) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardInset();
  const scroll = useRef<ScrollViewInstance>(null);
  const content = useRef<ViewInstance>(null);

  const leave = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }, [router]);
  const back = onBack ?? leave;

  // Android's back button takes the same step back as the arrow.
  useFocusEffect(useCallback(() => {
    if (!onBack) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      onBack();
      return true;
    });
    return () => sub.remove();
  }, [onBack]));

  // Once the keyboard is up, the field being typed in scrolls to the top of what is still in sight.
  useEffect(() => {
    if (keyboard === 0) return;
    const field = TextInput.State.currentlyFocusedInput();
    if (!field || !content.current) return;
    field.measureLayout(
      content.current,
      (_x, y) => scroll.current?.scrollTo({ y: Math.max(0, y - 40), animated: true }),
      () => undefined,
    );
  }, [keyboard]);

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 16 }]}>
      <View pointerEvents="none" style={styles.backdrop}>
        <View style={styles.glow} />
      </View>
      <StatusBar style="light" />
      <View style={[styles.header, isRtl() && styles.headerRtl]}>
        <Pressable onPress={back} hitSlop={8} accessibilityRole="button" accessibilityLabel={t("cancel")}>
          <Ionicons name={isRtl() ? "chevron-forward" : "chevron-back"} size={26} color="#f7f7fc" />
        </Pressable>
        <Text style={[styles.title, { textAlign: isRtl() ? "right" : "left" }]} numberOfLines={1}>{title}</Text>
      </View>
      <ScrollView
        ref={scroll}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View ref={content}>{children}</View>
      </ScrollView>
      {footer ? (
        <View style={[styles.footer, { paddingBottom: keyboard > 0 ? keyboard + 12 : insets.bottom + 20 }]}>{footer}</View>
      ) : (
        <View style={{ height: keyboard > 0 ? keyboard : insets.bottom }} />
      )}
      {overlay}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#090b16" },
  backdrop: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, overflow: "hidden" },
  glow: {
    position: "absolute",
    width: 340,
    height: 340,
    borderRadius: 170,
    top: -240,
    right: -120,
    backgroundColor: "#5c4dd8",
    opacity: 0.22,
  },
  // On a computer the page stays a phone-sized column in the middle.
  header: { width: "100%", maxWidth: 520, alignSelf: "center", flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 22, marginBottom: 14 },
  headerRtl: { flexDirection: "row-reverse" },
  title: { flex: 1, color: "#f7f7fc", fontSize: 22, fontWeight: "900" },
  scroll: { flex: 1 },
  scrollContent: { width: "100%", maxWidth: 520, alignSelf: "center", paddingHorizontal: 22, paddingTop: 4, paddingBottom: 24 },
  footer: {
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    paddingHorizontal: 22,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: "rgba(205, 210, 255, 0.08)",
  },
});
