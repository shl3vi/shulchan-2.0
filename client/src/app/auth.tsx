import { useEffect } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { redeemHostCode } from "@/game/api";
import { loadHost, saveHost } from "@/game/hostStore";

export default function AuthReturn() {
  const router = useRouter();
  const params = useLocalSearchParams<{ code?: string }>();
  const code = typeof params.code === "string" ? params.code : "";

  useEffect(() => {
    if (!code) {
      router.replace("/");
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
