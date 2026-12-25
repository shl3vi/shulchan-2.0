import { useEffect, useState, useSyncExternalStore } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { DarkTheme, Stack, ThemeProvider } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { GameSessionProvider, useGameSession } from "@/game/GameSession";
import { warmUpAds } from "@/ads/AdBanner";
import { loadRemoteConfig } from "@/game/remoteConfig";
import { acceptTerms, hasAcceptedTerms } from "@/game/terms";
import { isRtl, loadLocale, subscribeLocale, locale } from "@/i18n";
import { CrashScreen } from "@/ui/CrashScreen";
import { ServerDownNotice } from "@/ui/ServerDownNotice";
import { PageSlide } from "@/ui/PageSlide";
import { AnimatedSplash } from "@/ui/splash/AnimatedSplash";
import { TermsGate } from "@/ui/TermsGate";

const navigationTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: "#a8b2ff",
    background: "#090b16",
    card: "#14172a",
    text: "#f7f7fc",
    border: "rgba(205, 210, 255, 0.18)",
    notification: "#f3a66f",
  },
};

export default function RootLayout() {
  const app = (
    <ThemeProvider value={navigationTheme}>
      <CrashScreen>
        <GameSessionProvider>
          <Shell />
        </GameSessionProvider>
      </CrashScreen>
    </ThemeProvider>
  );
  // On the web Expo Router reports no notch at all, and leaves measuring it to the app. Without this, the installed
  // app on an iPhone draws under the clock and the Dynamic Island.
  return Platform.OS === "web" ? <SafeAreaProvider>{app}</SafeAreaProvider> : app;
}

function Shell() {
  const { ready: seatReady } = useGameSession();
  const [langReady, setLangReady] = useState(false);
  const [terms, setTerms] = useState<boolean | null>(null);
  // The browser has no native splash to continue, so guests go straight in.
  const [splash, setSplash] = useState(Platform.OS !== "web");
  const currentLocale = useSyncExternalStore(subscribeLocale, locale, locale);
  useEffect(() => {
    void loadLocale().finally(() => setLangReady(true));
    void hasAcceptedTerms().then(setTerms);
    void loadRemoteConfig().then(() => warmUpAds()).catch(() => undefined);
  }, []);
  const ready = seatReady && langReady && terms !== null;
  let content;
  // Until the seat check finishes nothing is painted here; the splash covers the screen.
  if (!ready) content = <View style={styles.hold} />;
  else if (!terms) {
    content = (
      <TermsGate
        key={currentLocale}
        onAccept={() => {
          void acceptTerms();
          setTerms(true);
        }}
      />
    );
  } else {
    content = (
      <>
        <AppStack key={currentLocale} />
        <ServerDownNotice key={`down-${currentLocale}`} />
      </>
    );
  }
  return (
    <View style={styles.root}>
      {content}
      {splash ? <AnimatedSplash ready={ready} onDone={() => setSplash(false)} /> : null}
    </View>
  );
}

function AppStack() {
  // Settings pages, and the create and join pages, slide in from the side the reader's text starts on.
  // On Android simple_push falls back to the default fade, so these need ios_from_*;
  // iOS treats ios_from_* as its normal push, which already slides.
  const settingsPage = { animation: isRtl() ? "ios_from_left" : "ios_from_right" } as const;
  return (
    <Stack
      activityEnabled={1}
      screenLayout={Platform.OS === "web" ? ({ route, children }) => <PageSlide slides={route.name !== "index"}>{children}</PageSlide> : undefined}
      screenOptions={{
        headerShown: false,
        animation: "simple_push",
        animationDuration: 400,
        animationMatchesGesture: true,
        fullScreenGestureEnabled: true,
        gestureEnabled: true,
        contentStyle: styles.home,
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="join" />
      <Stack.Screen name="create-table" options={settingsPage} />
      <Stack.Screen name="join-table" options={settingsPage} />
      <Stack.Screen name="table" />
      <Stack.Screen name="auth" />
      <Stack.Screen name="profile" options={settingsPage} />
      <Stack.Screen name="support" options={settingsPage} />
      <Stack.Screen name="legal" options={settingsPage} />
    </Stack>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  hold: { flex: 1, backgroundColor: "transparent" },
  home: { flex: 1, backgroundColor: "#090b16" },
});
