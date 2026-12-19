import { useCallback, useState } from "react";
import * as AppleAuthentication from "expo-apple-authentication";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { useFocusEffect } from "expo-router";
import { appleNonce, endHostSession, hostSession, redeemHostCode, signInUrl, signInWithApple, signInWithPassword } from "@/game/api";
import { errorText } from "@/game/errors";
import { loadHost, saveHost, type Host } from "@/game/hostStore";
import { t } from "@/i18n";

WebBrowser.maybeCompleteAuthSession();

/**
 * The signed-in host on this device, and the ways to sign in and out. Each screen that uses it reloads the host
 * whenever it comes into view, so a sign-in or sign-out on one screen shows on the others.
 */
export function useHost() {
  const [host, setHostState] = useState<Host | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const setHost = useCallback(async (next: Host | null) => {
    setHostState(next);
    await saveHost(next);
  }, []);

  useFocusEffect(useCallback(() => {
    void (async () => {
      const saved = await loadHost();
      if (!saved) {
        setHostState(null);
        return;
      }
      const alive = await hostSession(saved.token);
      if (alive === false) {
        await setHost(null);
        return;
      }
      const next = alive?.name && alive.name !== saved.name ? { ...saved, name: alive.name } : saved;
      if (next !== saved) await saveHost(next);
      setHostState(next);
    })();
  }, [setHost]));

  async function signIn() {
    setError(null);
    const back = Linking.createURL("auth");
    // The server sends the sign-in code only to the app's own link. Expo Go's link is its own (exp://),
    // so a sign-in there could never come back. Only a developer can be here, so the message is English only.
    if (!back.startsWith("shulchan://")) {
      setError("Google sign-in does not work in Expo Go. Use the LOOCHKA app, or join a table.");
      return;
    }
    setBusy(true);
    try {
      const result = await WebBrowser.openAuthSessionAsync(await signInUrl(back), back);
      if (result.type !== "success") return;
      const code = new URL(result.url).searchParams.get("code");
      if (!code) throw new Error(t("serverUnreachable"));
      const next = await redeemHostCode(code).catch(async (cause: unknown) => {
        const saved = await loadHost();
        if (saved) return saved;
        throw cause;
      });
      await setHost(next);
    } catch (cause) {
      setError(errorText(cause));
    } finally {
      setBusy(false);
    }
  }

  async function signInApple() {
    setError(null);
    setBusy(true);
    try {
      const nonce = await appleNonce();
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
        nonce: nonce.hashed,
      });
      if (!credential.identityToken) throw new Error(t("serverUnreachable"));
      const given = [credential.fullName?.givenName, credential.fullName?.familyName].filter(Boolean).join(" ");
      await setHost(await signInWithApple(credential.identityToken, nonce.value, given || undefined, credential.authorizationCode ?? undefined));
    } catch (cause) {
      if (cause && typeof cause === "object" && "code" in cause && cause.code === "ERR_REQUEST_CANCELED") return;
      setError(errorText(cause));
    } finally {
      setBusy(false);
    }
  }

  async function signInPassword(username: string, password: string) {
    setError(null);
    setBusy(true);
    try {
      await setHost(await signInWithPassword(username, password));
    } catch (cause) {
      setError(errorText(cause));
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    if (host) void endHostSession(host.token);
    setError(null);
    await setHost(null);
  }

  return { host, setHost, busy, setBusy, error, setError, signIn, signInApple, signInPassword, signOut };
}
