import { PermissionsAndroid, Platform } from "react-native";
import { t } from "@/i18n";

export async function allowCapture(kind: "camera" | "microphone") {
  if (Platform.OS !== "android") return true;
  const permission = kind === "camera" ? PermissionsAndroid.PERMISSIONS.CAMERA : PermissionsAndroid.PERMISSIONS.RECORD_AUDIO;
  if (await PermissionsAndroid.check(permission)) return true;
  // In the app's language, like everything else on screen. Android shows its own system prompt after this.
  const result = await PermissionsAndroid.request(permission, {
    title: t(kind === "camera" ? "captureCameraTitle" : "captureMicTitle"),
    message: t(kind === "camera" ? "captureCameraWhy" : "captureMicWhy"),
    buttonPositive: t("captureAllow"),
    buttonNegative: t("captureDeny"),
  });
  return result === PermissionsAndroid.RESULTS.GRANTED;
}
