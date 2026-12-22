import { useEffect } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { isWeb, redeemHostCode } from "@/game/api";
import { loadHost, saveHost } from "@/game/hostStore";

export default function AuthReturn() {
  const router = useRouter();
  const params = useLocalSearchParams<{ code?: string }>();
  const code = typeof params.code === "string" ? params.code : "";

  useEffect(() => {
    if (!code) {
      // On the web, Google also comes back here when the person said no: they return to the sign-in they left.
      router.replace(isWeb ? "/create-table" : "/");
      return;
    }
    void redeemHostCode(code)
      .then((host) => saveHost(host))
      .catch(async () => {
        if (await loadHost()) return;
      })
      // Sign-in starts only on the "Create a new table" page: land back on it, signed in.
      .finally(() => router.dismissTo("/create-table"));
  }, [code, router]);

  return null;
}
