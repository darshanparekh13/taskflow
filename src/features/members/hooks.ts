import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCurrentUser } from '@/features/auth/hooks';
import { projectKeys } from '@/features/projects/hooks';
import type { AddMemberBody, ProjectRole } from '@/types/api';
import { membersApi } from './api';

export const membersKey = (projectId: string) => ['projects', projectId, 'members'] as const;

export const useProjectMembers = (projectId: string) =>
  useQuery({ queryKey: membersKey(projectId), queryFn: () => membersApi.list(projectId) });

/** The signed-in user's role in a project (null = not a member, e.g. an admin browsing). */
export function useMyProjectRole(projectId: string): {
  role: ProjectRole | null;
  isLoading: boolean;
} {
  const me = useCurrentUser();
  const { data, isLoading } = useProjectMembers(projectId);
  return { role: data?.find((m) => m.user.id === me?.id)?.role ?? null, isLoading };
}

function useInvalidate(projectId: string) {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: membersKey(projectId) });
    // memberCount / owner on the project itself
    void qc.invalidateQueries({ queryKey: projectKeys.detail(projectId) });
  };
}

export function useAddMember(projectId: string) {
  const invalidate = useInvalidate(projectId);
  return useMutation({
    mutationFn: (body: AddMemberBody) => membersApi.add(projectId, body),
    onSuccess: invalidate,
    meta: { success: 'Member added', silent: true },
  });
}

export function useUpdateMember(projectId: string) {
  const invalidate = useInvalidate(projectId);
  return useMutation({
    mutationFn: ({ memberId, role }: { memberId: string; role: ProjectRole }) =>
      membersApi.update(projectId, memberId, { role }),
    onSuccess: invalidate,
    meta: { success: 'Role updated' },
  });
}

export function useRemoveMember(projectId: string) {
  const invalidate = useInvalidate(projectId);
  return useMutation({
    mutationFn: (memberId: string) => membersApi.remove(projectId, memberId),
    onSuccess: invalidate,
    meta: { success: 'Member removed' },
  });
}
