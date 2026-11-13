import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { UpdateRoleBody } from '@/types/api';
import { rolesApi } from './api';

const rolesKey = ['roles'] as const;

export const useRoles = () => useQuery({ queryKey: rolesKey, queryFn: rolesApi.list });

export const usePermissions = () =>
  useQuery({ queryKey: ['permissions'], queryFn: rolesApi.permissions, staleTime: Infinity });

const useInvalidate = () => {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: rolesKey });
};

export function useCreateRole() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: rolesApi.create,
    onSuccess: invalidate,
    meta: { success: 'Role created', silent: true },
  });
}

export function useUpdateRole() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateRoleBody }) => rolesApi.update(id, body),
    onSuccess: invalidate,
    meta: { success: 'Role saved' },
  });
}

export function useDeleteRole() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: rolesApi.remove,
    onSuccess: invalidate,
    meta: { success: 'Role deleted' },
  });
}
