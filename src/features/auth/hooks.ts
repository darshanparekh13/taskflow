import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect } from 'react';
import { can, type AnyPermission, type PermissionContext } from '@/lib/permissions';
import { useSession } from '@/stores/session';
import type { AuthResult } from '@/types/api';
import { authApi } from './api';

export const meKey = ['auth', 'me'] as const;

/** Current user from the persisted session; kept fresh by `useMeSync`. */
export const useCurrentUser = () => useSession((s) => s.user);

/** Revalidates the stored user against GET /auth/me (role/name changes, deactivation). */
export function useMeSync() {
  const hasTokens = useSession((s) => !!s.tokens);
  const setUser = useSession((s) => s.setUser);
  const { data } = useQuery({ queryKey: meKey, queryFn: authApi.me, enabled: hasTokens });
  useEffect(() => {
    if (data) setUser(data);
  }, [data, setUser]);
}

/** `can()` bound to the signed-in user. */
export function useCan() {
  const user = useCurrentUser();
  return useCallback(
    (permission: AnyPermission, ctx: Omit<PermissionContext, 'user'> = {}) =>
      can(permission, { ...ctx, user }),
    [user],
  );
}

const useStartSession = () => {
  const setSession = useSession((s) => s.setSession);
  return ({ user, tokens }: AuthResult) => setSession(user, tokens);
};

export function useLogin() {
  const start = useStartSession();
  return useMutation({ mutationFn: authApi.login, onSuccess: start, meta: { silent: true } });
}

export function useRegister() {
  const start = useStartSession();
  return useMutation({
    mutationFn: authApi.register,
    onSuccess: start,
    meta: { silent: true, success: 'Welcome to TaskFlow!' },
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const rt = useSession.getState().tokens?.refreshToken;
      // Best effort: the local session ends even if the server call fails.
      if (rt) await authApi.logout(rt).catch(() => undefined);
    },
    onSettled: () => {
      useSession.getState().clear();
      qc.clear();
    },
  });
}

export const useForgotPassword = () =>
  useMutation({ mutationFn: authApi.forgotPassword, meta: { silent: true } });

export const useResetPassword = () =>
  useMutation({
    mutationFn: authApi.resetPassword,
    meta: { silent: true, success: 'Password updated – sign in with your new password' },
  });

export function useUpdateMe() {
  const qc = useQueryClient();
  const setUser = useSession((s) => s.setUser);
  return useMutation({
    mutationFn: authApi.updateMe,
    onSuccess: (user) => {
      setUser(user);
      qc.setQueryData(meKey, user);
      void qc.invalidateQueries({ queryKey: ['users'] });
    },
    meta: { success: 'Profile saved' },
  });
}

export const useChangePassword = () =>
  useMutation({
    mutationFn: authApi.changePassword,
    meta: { silent: true, success: 'Password changed' },
  });
