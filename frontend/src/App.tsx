import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router/dom';
import type { CSSProperties } from 'react';
import { Toaster } from 'sonner';
import { useTheme } from './lib/theme';
import { router } from './router';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: true },
  },
});

// Sonner's own colour variables, set from the tokens so toasts follow the mode.
const TOAST_COLORS = {
  '--normal-bg': 'var(--color-panel)',
  '--normal-border': 'var(--color-line)',
  '--normal-text': 'var(--color-ink)',
} as CSSProperties;

export function App() {
  const theme = useTheme();
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <Toaster theme={theme} style={TOAST_COLORS} position="bottom-right" toastOptions={{ className: 'font-sans' }} />
    </QueryClientProvider>
  );
}
