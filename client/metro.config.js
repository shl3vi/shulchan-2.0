// https://docs.expo.dev/guides/customizing-metro/
const { getDefaultConfig } = require("expo/metro-config");
const path = require("node:path");
const tsconfig = require("./tsconfig.json");

const config = getDefaultConfig(__dirname);

// Each game's rules live in its engine service, which runs them for real. The app imports the same
// file through a "@rules/<game>" path in tsconfig.json, so Metro must be allowed to read its folder.
const rulesFolders = Object.entries(tsconfig.compilerOptions.paths)
  .filter(([alias]) => alias.startsWith("@rules/"))
  .map(([, [file]]) => path.dirname(path.resolve(__dirname, file)));
config.watchFolders = [...(config.watchFolders ?? []), ...rulesFolders];

module.exports = config;
