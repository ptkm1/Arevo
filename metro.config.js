const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

// Configurar o resolver para reconhecer o alias @
config.resolver.alias = {
  '@': path.join(__dirname, 'app', '_src'),
};

// expo-router/_ctx → app/_ctx.<platform>.js (regex exclui ./_src/ das rotas)
const origResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === 'expo-router/_ctx') {
    const p = platform ?? 'web';
    const suffix = p === 'android' ? 'android' : p === 'ios' ? 'ios' : 'web';
    return {
      filePath: path.resolve(__dirname, 'app', `_ctx.${suffix}.js`),
      type: 'sourceFile',
    };
  }
  if (origResolveRequest) {
    return origResolveRequest(context, moduleName, platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;


