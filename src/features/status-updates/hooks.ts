import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import type { Page } from '@/lib/apiClient';
import { projectKeys } from '@/features/projects/hooks';
import type { CreateStatusUpdateBody, StatusUpdate, UpdateStatusUpdateBody } from '@/types/api';
import { statusUpdatesApi } from './api';

const feedKey = (projectId: string) => ['projects', projectId, 'status-updates'] as const;
const commentsKey = (id: string) => ['status-updates', id, 'comments'] as const;

/** Newest-first feed with "load more" paging. */
export const useStatusFeed = (projectId: string) =>
  useInfiniteQuery({
    queryKey: feedKey(projectId),
    queryFn: ({ pageParam }) => statusUpdatesApi.list(projectId, pageParam),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined,
  });

function useInvalidateFeed(projectId: string) {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: feedKey(projectId) });
    // rule 8: health on the project header follows the newest update
    void qc.invalidateQueries({ queryKey: projectKeys.detail(projectId) });
    void qc.invalidateQueries({ queryKey: ['projects', 'list'] });
  };
}

export function useCreateStatusUpdate(projectId: string) {
  const invalidate = useInvalidateFeed(projectId);
  return useMutation({
    mutationFn: (body: CreateStatusUpdateBody) => statusUpdatesApi.create(projectId, body),
    onSuccess: invalidate,
    meta: { success: 'Status update posted', silent: true },
  });
}

export function useEditStatusUpdate(projectId: string) {
  const invalidate = useInvalidateFeed(projectId);
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateStatusUpdateBody }) =>
      statusUpdatesApi.update(id, body),
    onSuccess: invalidate,
    meta: { success: 'Status update saved', silent: true },
  });
}

export function useDeleteStatusUpdate(projectId: string) {
  const invalidate = useInvalidateFeed(projectId);
  return useMutation({
    mutationFn: statusUpdatesApi.remove,
    onSuccess: invalidate,
    meta: { success: 'Status update deleted' },
  });
}

/** Reaction toggle: the response replaces the update in the cached feed. */
export function useReact(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, emoji }: { id: string; emoji: string }) => statusUpdatesApi.react(id, emoji),
    onSuccess: (u) =>
      qc.setQueryData<InfiniteData<Page<StatusUpdate>>>(
        feedKey(projectId),
        (feed) =>
          feed && {
            ...feed,
            pages: feed.pages.map((p) => ({
              ...p,
              data: p.data.map((x) => (x.id === u.id ? u : x)),
            })),
          },
      ),
  });
}

export const useUpdateComments = (id: string, enabled: boolean) =>
  useQuery({ queryKey: commentsKey(id), queryFn: () => statusUpdatesApi.comments(id), enabled });

export function useUpdateCommentMutations(projectId: string, updateId: string) {
  const qc = useQueryClient();
  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: commentsKey(updateId) });
    void qc.invalidateQueries({ queryKey: feedKey(projectId) }); // commentCount
  };
  return {
    add: useMutation({
      mutationFn: (body: string) => statusUpdatesApi.addComment(updateId, body),
      onSuccess: invalidate,
    }),
    remove: useMutation({
      mutationFn: statusUpdatesApi.removeComment,
      onSuccess: invalidate,
      meta: { success: 'Comment deleted' },
    }),
  };
}
