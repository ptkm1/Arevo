// Substitui expo-router/_ctx (via metro.config.js) para excluir app/_src das rotas.
export const ctx = require.context(
  process.env.EXPO_ROUTER_APP_ROOT,
  true,
  /^(?:\.\/)(?!_src\/)(?!_ctx\.)(?!(?:(?:(?:.*\+api)|(?:\+html)|(?:\+middleware)))\.[tj]sx?$).*(?:\.android|\.web)?\.[tj]sx?$/,
  process.env.EXPO_ROUTER_IMPORT_MODE,
);
