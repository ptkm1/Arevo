import { useRouter, type Href } from 'expo-router';

/**
 * Voltar para a pilha anterior, ou `router.replace(fallback)` se não houver histórico.
 * Sem `fallback`, só expõe `onBackPress` quando `router.canGoBack()` (útil em telas que também são raiz de tab).
 */
export function useSubScreenBack(fallback?: Href): { onBackPress: (() => void) | undefined } {
  const router = useRouter();

  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    if (fallback !== undefined) {
      router.replace(fallback);
    }
  };

  const show = router.canGoBack() || fallback !== undefined;
  return { onBackPress: show ? goBack : undefined };
}
