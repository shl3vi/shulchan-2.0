const { withAndroidManifest } = require("expo/config-plugins");

/**
 * The WebRTC library declares a screen-sharing service (foreground service type mediaProjection) in its own
 * manifest, and Gradle merges it into the app. LOOCHKA never shares the screen, so the service is taken out of the
 * merged manifest. That keeps Play Console from asking for a foreground service declaration the app has no use for.
 * The permissions that came with it (FOREGROUND_SERVICE and the rest) are in app.json's blockedPermissions.
 */
const SERVICE = "com.oney.WebRTCModule.MediaProjectionService";

function withoutScreenShareService(config) {
  return withAndroidManifest(config, (config) => {
    const manifest = config.modResults.manifest;
    manifest.$ = { ...manifest.$, "xmlns:tools": "http://schemas.android.com/tools" };
    const application = manifest.application?.[0];
    if (!application) return config;
    const services = (application.service ?? []).filter((service) => service.$?.["android:name"] !== SERVICE);
    services.push({ $: { "android:name": SERVICE, "tools:node": "remove" } });
    application.service = services;
    return config;
  });
}

module.exports = withoutScreenShareService;
