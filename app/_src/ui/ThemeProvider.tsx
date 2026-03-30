import { createContext, PropsWithChildren, useContext } from 'react';
import { theme, AppTheme } from '@/ui/theme';

type ThemeContextType = {
  tokens: AppTheme;
};

const ThemeContext = createContext<ThemeContextType>({ tokens: theme.light });

export function ThemeProvider({ children }: PropsWithChildren): JSX.Element {
  const value: ThemeContextType = { tokens: theme.light };
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextType {
  return useContext(ThemeContext);
}
