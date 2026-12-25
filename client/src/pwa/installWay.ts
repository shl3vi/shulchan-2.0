/**
 * How the browser build can be installed from this browser:
 * `prompt` the browser shows its own install question; `ios` and `mac` by hand from Share or the File menu;
 * `menu` from the browser's own menu; `in-app` not at all, because another app is showing the page; `leave` the same,
 * but in an app the page can ask to open the real browser (leaveAppUrl).
 */
export type InstallWay = "prompt" | "ios" | "mac" | "menu" | "in-app" | "leave";

type Device = { agent: string; touchPoints: number };
type Browser = Device & { canPrompt: boolean };

/** Browsers inside other apps. They cannot add a page to the home screen. */
const IN_APP = /FBAN|FBAV|FB_IAB|Instagram|Barcelona|\bLine\/|MicroMessenger|Snapchat|TikTok|musical_ly|BytedanceWebview|LinkedInApp|; wv\)/i;

// An iPad says it is a Mac, but a Mac has no touch screen.
const isIos = ({ agent, touchPoints }: Device) => /iPhone|iPad|iPod/i.test(agent) || (/Macintosh/i.test(agent) && touchPoints > 1);

/**
 * A browser on an iPhone where a person could sign in: Safari, Chrome and the like. Not an iPad, and not a browser
 * inside another app, where Google refuses to sign anyone in.
 */
export function isIphoneBrowser(agent: string) {
  return /iPhone/i.test(agent) && /Safari\//.test(agent) && !IN_APP.test(agent);
}

/**
 * The address that makes Instagram, Threads or Facebook open `target` in the phone's own browser. Null anywhere else:
 * an app that does not know these addresses can replace the page with an error.
 * Android's is documented. The iPhone ones are not, and work only when opened during a tap; Instagram also asks the
 * person first. Any of them can fail without a sign, so the page must still show another way out.
 */
export function leaveAppUrl(device: Device, target: string): string | null {
  const { agent } = device;
  const threads = /Barcelona/i.test(agent);
  const instagram = /Instagram/i.test(agent);
  if (!threads && !instagram && !/FBAN|FBAV|FB_IAB/i.test(agent)) return null;
  const { protocol, host, pathname, search } = new URL(target);
  const address = `${host}${pathname}${search}`;
  if (/Android/i.test(agent)) {
    return `intent://${address}#Intent;scheme=${protocol.slice(0, -1)};action=android.intent.action.VIEW;`
      + `category=android.intent.category.BROWSABLE;S.browser_fallback_url=${encodeURIComponent(target)};end`;
  }
  if (!isIos(device)) return null;
  if (threads || instagram) return `${threads ? "barcelona" : "instagram"}://extbrowser/?url=${encodeURIComponent(target)}`;
  return `x-safari-${protocol}//${address}`;
}

export function installWay({ agent, touchPoints, canPrompt }: Browser): InstallWay {
  if (canPrompt) return "prompt";
  if (leaveAppUrl({ agent, touchPoints }, "https://loochka.com/")) return "leave";
  if (IN_APP.test(agent)) return "in-app";
  if (isIos({ agent, touchPoints })) return /Safari\//.test(agent) ? "ios" : "in-app";
  if (/Macintosh/i.test(agent) && /Version\/[\d.]+ Safari\//.test(agent)) return "mac";
  return "menu";
}
