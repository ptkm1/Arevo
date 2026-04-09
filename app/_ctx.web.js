// Substitui expo-router/_ctx (via metro.config.js) para excluir app/_src das rotas.
// Ver comentário em _ctx.android.js (EXPO_ROUTER_APP_ROOT não fiável aqui).
export const ctx = require.context(
  './',
  true,
  /^(?:\.\/)(?!_src\/)(?!_ctx\.)(?!(?:(?:(?:.*\+api)|(?:\+middleware)|(?:\+(html|native-intent))))\.[tj]sx?$).*(?:\.android|\.ios|\.native)?\.[tj]sx?$/,
  'sync',
);
