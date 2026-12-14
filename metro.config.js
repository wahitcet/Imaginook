// Learn more https://docs.expo.dev/guides/customizing-metro
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// react-three-fiber's native build loads three with require(), which picks three.cjs: that file calls
// process.emitWarning (missing in React Native) and would also be a second copy of three next to the one our
// own `import`s get. Every `three` resolves to the one ES module build instead.
const threeModule = path.resolve(__dirname, 'node_modules/three/build/three.module.js');
const upstream = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === 'three') return { type: 'sourceFile', filePath: threeModule };
  return (upstream ?? context.resolveRequest)(context, moduleName, platform);
};

module.exports = config;
