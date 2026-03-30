/**
 * `true` = não exige login para abrir tabs e rotas protegidas (útil para testes locais).
 * Produção: deve ser `false` para respeitar sessão Supabase (AsyncStorage).
 */
export const SKIP_AUTH_GUARD = false;
