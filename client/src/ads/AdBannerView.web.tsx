import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { remoteConfig } from "@/game/remoteConfig";
import { useRemoteConfig } from "@/game/UpdateNotice";

/** The parts of Google's page scripts used here. `googlefc` and `__tcfapi` come with the consent message. */
type AdWindow = Window & {
  adsbygoogle?: unknown[];
  googlefc?: { callbackQueue?: unknown[]; showRevocationMessage?: () => void };
  __tcfapi?: (command: string, version: number, callback: (data: { gdprApplies?: boolean } | null, ok: boolean) => void) => void;
};

/** How long to wait for Google to say whether consent rules apply to this player. */
const CONSENT_WAIT_MS = 5000;

let started: Promise<boolean> | null = null;

/**
 * Loads AdSense once. The script also shows Google's consent message to players in the EEA, UK and Switzerland,
 * and holds back ads until they answer. False when it could not load, as with an ad blocker.
 */
export function prepareAds() {
  const { mode, clientId } = remoteConfig().ads.web;
  if (mode !== "live") return Promise.resolve(false);
  started ??= new Promise<boolean>((resolve) => {
    const script = document.createElement("script");
    script.async = true;
    script.crossOrigin = "anonymous";
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${clientId}`;
    script.onload = () => resolve(true);
    script.onerror = () => {
      script.remove();
      // The next table tries again.
      started = null;
      resolve(false);
    };
    document.head.append(script);
  });
  return started;
}

/** Where consent was asked, the player must be able to change the answer later. */
export async function adPrivacyRequired() {
  if (!(await prepareAds())) return false;
  const page = window as AdWindow;
  return new Promise<boolean>((resolve) => {
    setTimeout(() => resolve(false), CONSENT_WAIT_MS);
    page.googlefc ??= {};
    page.googlefc.callbackQueue ??= [];
    page.googlefc.callbackQueue.push({
      CONSENT_DATA_READY: () => {
        if (!page.__tcfapi) return resolve(false);
        page.__tcfapi("addEventListener", 0, (data, ok) => resolve(ok && data?.gdprApplies === true));
      },
    });
  });
}

export async function showAdPrivacyOptions() {
  (window as AdWindow).googlefc?.showRevocationMessage?.();
}

/** One ad for one visit to a table. It is never asked for again or hidden while it shows: AdSense forbids both. */
export function AdBannerView({ onEmpty }: { onEmpty?: () => void }) {
  const { mode, clientId, slotId } = useRemoteConfig().ads.web;
  const [ready, setReady] = useState(false);
  const unit = useRef<HTMLModElement>(null);
  const empty = useRef(onEmpty);

  useEffect(() => {
    empty.current = onEmpty;
  }, [onEmpty]);

  useEffect(() => {
    if (mode !== "live") return;
    let here = true;
    void prepareAds().then((ok) => {
      if (!here) return;
      if (ok) setReady(true);
      else empty.current?.();
    });
    return () => {
      here = false;
    };
  }, [mode]);

  useEffect(() => {
    const element = unit.current;
    if (!ready || !element) return;
    const watch = new MutationObserver(() => {
      if (element.dataset.adStatus === "unfilled") empty.current?.();
    });
    watch.observe(element, { attributes: true, attributeFilter: ["data-ad-status"] });
    // An element that already has its ad must not be pushed twice.
    if (!element.dataset.adsbygoogleStatus) {
      const page = window as AdWindow;
      try {
        (page.adsbygoogle ??= []).push({});
      } catch {
        empty.current?.();
      }
    }
    return () => watch.disconnect();
  }, [ready]);

  if (mode === "test") {
    return (
      <View style={styles.sample}>
        <Text style={styles.sampleText}>320 × 50</Text>
      </View>
    );
  }
  if (mode !== "live" || !ready) return null;
  return (
    <ins
      ref={unit}
      className="adsbygoogle"
      style={{ display: "inline-block", width: 320, height: 50 }}
      data-ad-client={clientId}
      data-ad-slot={slotId}
    />
  );
}

const styles = StyleSheet.create({
  sample: { width: 320, height: 50, alignItems: "center", justifyContent: "center", backgroundColor: "#2a2f52" },
  sampleText: { color: "#a8b2ff", fontSize: 12, fontWeight: "600" },
});
