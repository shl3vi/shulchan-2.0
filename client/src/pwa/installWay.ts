/**
 * How the browser build can be installed from this browser:
 * `prompt` the browser shows its own install question; `ios` and `mac` by hand from Share or the File menu;
 * `menu` from the browser's own menu; `in-app` not at all, because another app is showing the page.
 */
export type InstallWay = "prompt" | "ios" | "mac" | "menu" | "in-app";

type Browser = { agent: string; touchPoints: number; canPrompt: boolean };

/** Browsers inside other apps. They cannot add a page to the home screen. */
const IN_APP = /FBAN|FBAV|FB_IAB|Instagram|\bLine\/|MicroMessenger|Snapchat|TikTok|musical_ly|BytedanceWebview|LinkedInApp|; wv\)/i;

export function installWay({ agent, touchPoints, canPrompt }: Browser): InstallWay {
  if (canPrompt) return "prompt";
  if (IN_APP.test(agent)) return "in-app";
  // An iPad says it is a Mac, but a Mac has no touch screen.
  const mac = /Macintosh/i.test(agent);
  if (/iPhone|iPad|iPod/i.test(agent) || (mac && touchPoints > 1)) return /Safari\//.test(agent) ? "ios" : "in-app";
  if (mac && /Version\/[\d.]+ Safari\//.test(agent)) return "mac";
  return "menu";
}
