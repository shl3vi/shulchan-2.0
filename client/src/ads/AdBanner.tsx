import { useEffect, useState, type ComponentType } from "react";
import { NativeModules, Platform } from "react-native";
import { remoteConfig, type RemoteConfig } from "@/game/remoteConfig";
import { useRemoteConfig } from "@/game/UpdateNotice";

/** Expo Go has no AdMob native module, so the banner stays out of that binary. */
const web = Platform.OS === "web";
const adsSupported = web || NativeModules.RNGoogleMobileAdsModule != null;
const modeFor = (config: RemoteConfig) => (web ? config.ads.web.mode : config.ads.mode);

/**
 * Run at launch, so a consent form appears on the home screen and not in the middle of a hand.
 * Not in a browser: an invite link has the table's password in the page address, so Google's script waits for a table.
 */
export async function warmUpAds() {
  if (web || !adsSupported || remoteConfig().ads.mode === "off") return;
  const mod = await import("@/ads/AdBannerView");
  await mod.prepareAds();
}

/** The "change my ad choices" action, or null when this player was never asked. */
export async function adPrivacyAction() {
  if (!adsSupported || (web && modeFor(remoteConfig()) !== "live")) return null;
  const mod = await import("@/ads/AdBannerView");
  return (await mod.adPrivacyRequired()) ? mod.showAdPrivacyOptions : null;
}

/** `onEmpty` is called when there turned out to be no ad, so the space kept for it can be given back. */
export function AdBanner({ onEmpty }: { onEmpty?: () => void }) {
  const config = useRemoteConfig();
  const on = modeFor(config) !== "off";
  const [Banner, setBanner] = useState<ComponentType<{ onEmpty?: () => void }> | null>(null);

  useEffect(() => {
    if (!adsSupported || !on) return;
    let live = true;
    void import("@/ads/AdBannerView").then((mod) => {
      if (live) setBanner(() => mod.AdBannerView);
    });
    return () => {
      live = false;
    };
  }, [on]);

  if (!on || !Banner) return null;
  return <Banner onEmpty={onEmpty} />;
}
