// Lets the app use the website's pure rules in ../src/lib (docs/mobile-plan.md): post
// checks, labels, wording. Only "@/lib/..." is mapped; nothing else from the website is
// reachable, and scripts/mobile-shared.test.ts checks those files stay free of server code.
const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
const SHARED = path.resolve(__dirname, "../src/lib");

config.watchFolders = [...(config.watchFolders ?? []), SHARED];
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName.startsWith("@/lib/")) {
    return context.resolveRequest(context, path.join(SHARED, moduleName.slice("@/lib/".length)), platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
