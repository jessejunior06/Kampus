// Lets the app use the website's pure rules in ../src/lib (docs/mobile-plan.md): post
// checks, labels, wording. Only "@/lib/..." is mapped; nothing else from the website is
// reachable, and scripts/mobile-shared.test.ts checks those files stay free of server code.
const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
const SHARED = path.resolve(__dirname, "../src/lib");

config.watchFolders = [...(config.watchFolders ?? []), SHARED];
// Packages a shared file imports (zod, say) come from the app's own node_modules,
// as if imported from the app, never from the website's.
const APP_ORIGIN_FILE = path.join(__dirname, "package.json");
const isPackage = (name) => !name.startsWith(".") && !name.startsWith("/") && !name.startsWith("@/");

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName.startsWith("@/lib/")) {
    return context.resolveRequest(context, path.join(SHARED, moduleName.slice("@/lib/".length)), platform);
  }
  if (isPackage(moduleName) && context.originModulePath.startsWith(SHARED)) {
    return context.resolveRequest({ ...context, originModulePath: APP_ORIGIN_FILE }, moduleName, platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
