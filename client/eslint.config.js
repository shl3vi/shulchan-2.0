// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require("eslint-config-expo/flat");

// The game layers, flagged in the editor as you type. src/games/layers.test.ts checks the same
// rules in CI and fails the build. See src/games/docs/README.md.
const SERVER = ["@/game/GameSession", "@/game/api", "socket.io-client"];

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ["dist/*"],
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/games/*/model/**"],
    rules: {
      "no-restricted-imports": ["error", {
        patterns: [{ group: ["@rules/*"], message: "Only a game's model imports its rules." }],
      }],
    },
  },
  {
    files: ["src/games/*/screens/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": ["error", {
        paths: SERVER.map((name) => ({ name, message: "Screens only draw. Send intents through the game's model." })),
        patterns: [{ group: ["@rules/*"], message: "Screens read the rules through the game's model." }],
      }],
    },
  },
  {
    files: ["src/games/*/model/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": ["error", {
        patterns: [{
          group: ["react-native", "react-native-*", "expo-*", "@expo/*", "three", "@react-three/*", "@/ui/*", "@/table/*", "@/media/*", "@/ads/*", "@/assets/*", "@/game/sfx", "**/screens/**"],
          message: "The model never draws or plays sound. Report what changed and let the screen do it.",
        }],
      }],
    },
  },
]);
