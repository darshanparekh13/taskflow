import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, API_MODE } from '@/lib/apiClient';
import { useSession } from '@/stores/session';
import type { Success } from '@/types/api';

/** Mirrors the mock's config shape (components never import src/mocks). */
export interface MockSettings {
  latencyEnabled: boolean;
  minLatencyMs: number;
  maxLatencyMs: number;
  failuresEnabled: boolean;
  failureRate: number;
  simulateRealtime: boolean;
}

const key = ['mock', 'config'] as const;

export const useMockSettings = () =>
  useQuery({
    queryKey: key,
    queryFn: () => api.get<MockSettings>('/_mock/config'),
    enabled: API_MODE === 'mock',
  });

export function useUpdateMockSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<MockSettings>) => api.patch<MockSettings>('/_mock/config', patch),
    onSuccess: (data) => qc.setQueryData(key, data),
    meta: { success: 'Mock settings saved' },
  });
}

/** The reseed wipes every session, so the caller is signed out afterwards. */
export function useResetDemoData() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<Success>('/_mock/reset'),
    onSuccess: () => {
      useSession.getState().clear();
      qc.clear();
    },
    meta: { success: 'Demo data reset – sign in again' },
  });
}
