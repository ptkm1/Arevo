import { PropsWithChildren, ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '@/state/queryClient';
import { AuthProvider } from '@/hooks/useAuth';
import { ThemeProvider } from '@/ui/ThemeProvider';

export function AppProviders({ children }: PropsWithChildren): ReactNode {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>{children}</AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default AppProviders;
