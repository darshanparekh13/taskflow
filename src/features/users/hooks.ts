import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { UpdateUserBody, UsersQuery } from '@/types/api';
import { usersApi } from './api';

export const usersKey = ['users'] as const;

export const useUsers = (query: UsersQuery) =>
  useQuery({
    queryKey: [...usersKey, 'list', query],
    queryFn: () => usersApi.list(query),
    placeholderData: keepPreviousData,
  });

/** All active users for pickers (assignees, members, DMs). 100 = spec max page size. */
export const useAllUsers = () =>
  useQuery({
    queryKey: [...usersKey, 'all'],
    queryFn: () => usersApi.list({ pageSize: 100, isActive: true }),
    select: (page) => page.data,
    staleTime: 5 * 60_000,
  });

const useInvalidateUsers = () => {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: usersKey });
};

export function useCreateUser() {
  const invalidate = useInvalidateUsers();
  return useMutation({
    mutationFn: usersApi.create,
    onSuccess: invalidate,
    meta: { success: 'User created', silent: true },
  });
}

export function useUpdateUser() {
  const invalidate = useInvalidateUsers();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateUserBody }) => usersApi.update(id, body),
    onSuccess: invalidate,
    meta: { success: 'User updated' },
  });
}

export function useDeleteUser() {
  const invalidate = useInvalidateUsers();
  return useMutation({
    mutationFn: usersApi.remove,
    onSuccess: invalidate,
    meta: { success: 'User deleted' },
  });
}
