import { MutationCache, QueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { isApiError } from './apiClient';

declare module '@tanstack/react-query' {
  interface Register {
    /** `success`: toast text on success. `silent`: skip the global error toast (caller handles it). */
    mutationMeta: { success?: string; silent?: boolean };
  }
}

export const errorMessage = (e: unknown) =>
  isApiError(e) || e instanceof Error ? e.message : 'Something went wrong';

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // 4xx will not fix itself on retry
        retry: (count, e) => !(isApiError(e) && e.status >= 400 && e.status < 500) && count < 2,
      },
    },
    // Every mutation gets a success/failure toast from one place.
    mutationCache: new MutationCache({
      onSuccess: (_d, _v, _c, m) => {
        if (m.meta?.success) toast.success(m.meta.success);
      },
      onError: (e, _v, _c, m) => {
        if (!m.meta?.silent) toast.error(errorMessage(e));
      },
    }),
  });
}

export const queryClient = createQueryClient();
