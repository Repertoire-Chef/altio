// Metro setup for Privy (docs.privy.io/basics/react-native/installation, "Metro build configuration").
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// The backend (server/) has its own node_modules; keep Metro out of it.
const serverDir = path.join(__dirname, 'server');
config.resolver.blockList = [new RegExp(`^${serverDir.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[/\\\\].*`)];

config.resolver.resolveRequest = (context, moduleName, platform) => {
  // Package exports in `isows` (a viem dependency) and `zustand@4` are incompatible with Metro.
  if (moduleName === 'isows' || moduleName.startsWith('zustand')) {
    const ctx = { ...context, unstable_enablePackageExports: false };
    return ctx.resolveRequest(ctx, moduleName, platform);
  }
  // `jose` must resolve to its browser build.
  if (moduleName === 'jose') {
    const ctx = { ...context, unstable_conditionNames: ['browser'] };
    return ctx.resolveRequest(ctx, moduleName, platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
