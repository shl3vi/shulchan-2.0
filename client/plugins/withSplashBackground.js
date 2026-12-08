const fs = require("fs");
const path = require("path");
const { AndroidConfig, withAndroidStyles, withDangerousMod, withMainActivity } = require("expo/config-plugins");

const SPLASH = "splash_full";
const BACKGROUND = "#070a14";

function withSplashBackground(config) {
  config = withDangerousMod(config, [
    "android",
    async (config) => {
      const res = path.join(config.modRequest.platformProjectRoot, "app/src/main/res");
      // The static first frame of the animated splash (src/ui/splash), one file per screen density.
      const art = path.join(config.modRequest.projectRoot, "assets/splash/android");
      for (const dir of fs.readdirSync(art)) {
        fs.mkdirSync(path.join(res, dir), { recursive: true });
        fs.copyFileSync(path.join(art, dir, "splash_art.png"), path.join(res, dir, "splash_art.png"));
      }
      const drawableDir = path.join(res, "drawable");
      fs.mkdirSync(drawableDir, { recursive: true });
      // The art is 360 x 500 dp, centered on the whole window: the same box AnimatedSplash draws in,
      // so the animation starts exactly where this picture is.
      fs.writeFileSync(
        path.join(drawableDir, `${SPLASH}_bg.xml`),
        `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
  <item>
    <shape android:shape="rectangle">
      <solid android:color="${BACKGROUND}" />
    </shape>
  </item>
  <item android:gravity="center" android:width="360dp" android:height="500dp" android:drawable="@drawable/splash_art" />
</layer-list>
`,
      );
      fs.writeFileSync(
        path.join(drawableDir, "splash_empty.xml"),
        `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android">
  <size android:width="1dp" android:height="1dp" />
  <solid android:color="@android:color/transparent" />
</shape>
`,
      );
      return config;
    },
  ]);

  config = withAndroidStyles(config, (config) => {
    const splashTheme = { name: "Theme.App.SplashScreen", parent: "Theme.SplashScreen" };
    const appTheme = { name: "AppTheme", parent: "Theme.AppCompat.DayNight.NoActionBar" };
    config.modResults = AndroidConfig.Styles.assignStylesValue(config.modResults, {
      add: true,
      parent: splashTheme,
      name: "android:windowBackground",
      value: `@drawable/${SPLASH}_bg`,
    });
    config.modResults = AndroidConfig.Styles.assignStylesValue(config.modResults, {
      add: true,
      parent: appTheme,
      name: "android:windowBackground",
      value: `@drawable/${SPLASH}_bg`,
    });
    config.modResults = AndroidConfig.Styles.assignStylesValue(config.modResults, {
      add: true,
      parent: splashTheme,
      name: "windowSplashScreenAnimatedIcon",
      value: "@drawable/splash_empty",
    });
    config.modResults = AndroidConfig.Styles.assignStylesValue(config.modResults, {
      add: true,
      parent: splashTheme,
      name: "windowSplashScreenBackground",
      value: BACKGROUND,
    });
    return config;
  });

  return withMainActivity(config, (config) => {
    const needle = "SplashScreenManager.registerOnActivity(this)";
    if (!config.modResults.contents.includes("SplashScreenManager.hide()")) {
      config.modResults.contents = config.modResults.contents.replace(
        needle,
        `${needle}\n    SplashScreenManager.hide()`,
      );
    }
    return config;
  });
}

module.exports = withSplashBackground;
