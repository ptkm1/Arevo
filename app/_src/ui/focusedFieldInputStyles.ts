import type { AppTheme } from '@/ui/theme';
import type { TextStyle } from 'react-native';

type ThemeSlice = Pick<AppTheme, 'colors' | 'shadows'>;

/**
 * Retorna estilos de superfície (fundo, borda, texto) para TextInput,
 * com borda primária e sombra leve quando `focused` coincide com `fieldKey`.
 */
export function focusedFieldInputStyles(
  tokens: ThemeSlice,
  focused: string | null | undefined,
  fieldKey: string,
): (TextStyle | false | undefined)[] {
  const isFocused = focused === fieldKey;
  return [
    {
      backgroundColor: tokens.colors.bgMuted,
      borderColor: isFocused ? tokens.colors.primary : tokens.colors.stroke,
      color: tokens.colors.textStrong,
    },
    isFocused && (tokens.shadows?.soft as TextStyle | undefined),
  ];
}
