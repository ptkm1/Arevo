// Substitui expo-router/_ctx (via metro.config.js) para excluir app/_src das rotas.
// Usar './' em vez de process.env.EXPO_ROUTER_APP_ROOT: no build nativo esse env pode não ser
// substituído neste ficheiro, require.context fica vazio e aparece o ecrã "Welcome to Expo".
export const ctx = require.context(
  './',
  true,
  /^(?:\.\/)(?!_src\/)(?!_ctx\.)(?!(?:(?:(?:.*\+api)|(?:\+html)|(?:\+middleware)))\.[tj]sx?$).*(?:\.ios|\.web)?\.[tj]sx?$/,
  'sync',
);
