import { shareLinkPath } from "@/game/shareLink";

/** The router calls this with every link that opens the app, before it picks a screen. */
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try {
    return shareLinkPath(path);
  } catch {
    // A link must never stop the app from opening.
    return path;
  }
}
