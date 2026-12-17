'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { Toaster } from 'sonner';
import { ApiError } from '@/lib/api-client';

const retry = (failureCount: number, error: Error) =>
  failureCount < 1 && !(error instanceof ApiError && error.status >= 400 && error.status < 500);

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 10_000, retry } } }));
  return (
    <QueryClientProvider client={client}>
      {children}
      <Toaster position="top-center" theme="system" richColors containerAriaLabel="Avisos" />
      {/* Los avisos de abajo ("quedó libre · Deshacer") quedan arriba de la navegación. Van en un Toaster propio
          (`toasterId: 'bottom'`): sonner comparte las alturas dentro de cada uno y estiraba los de arriba. */}
      <Toaster
        id="bottom"
        position="bottom-center"
        theme="system"
        richColors
        containerAriaLabel="Avisos de abajo"
        mobileOffset={{ bottom: 'calc(9.5rem + env(safe-area-inset-bottom))' }}
        offset={{ bottom: '6.5rem' }}
      />
    </QueryClientProvider>
  );
}
