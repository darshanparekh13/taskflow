import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { invalidateTaskViews } from '@/features/tasks/hooks';
import { api } from '@/lib/apiClient';
import type {
  CreateTimeEntryBody,
  Success,
  TimeEntriesQuery,
  TimeEntry,
  UpdateTimeEntryBody,
} from '@/types/api';

export const timeApi = {
  forTask: (taskId: string) => api.get<TimeEntry[]>(`/tasks/${taskId}/time-entries`),
  create: (taskId: string, body: CreateTimeEntryBody) =>
    api.post<TimeEntry>(`/tasks/${taskId}/time-entries`, body),
  start: (taskId: string) => api.post<TimeEntry>(`/tasks/${taskId}/timer/start`),
  stop: (taskId: string) => api.post<TimeEntry>(`/tasks/${taskId}/timer/stop`),
  myTimer: () => api.get<TimeEntry | null>('/me/timer'),
  update: (id: string, body: UpdateTimeEntryBody) =>
    api.patch<TimeEntry>(`/time-entries/${id}`, body),
  remove: (id: string) => api.delete<Success>(`/time-entries/${id}`),
  list: (query: TimeEntriesQuery) => api.getPage<TimeEntry>('/time-entries', query),
};

const all = ['time'] as const;

/** The running timer lives on the server (GET /me/timer), so it survives refreshes and devices. */
export const useMyTimer = () =>
  useQuery({ queryKey: [...all, 'running'], queryFn: timeApi.myTimer });

export const useTaskTime = (taskId: string) =>
  useQuery({ queryKey: [...all, 'task', taskId], queryFn: () => timeApi.forTask(taskId) });

export const useTimeEntries = (query: TimeEntriesQuery, enabled = true) =>
  useQuery({
    queryKey: [...all, 'list', query],
    queryFn: () => timeApi.list(query),
    placeholderData: keepPreviousData,
    enabled,
  });

/** Time changes move loggedMinutes on tasks, so task views refresh too. */
function useInvalidate() {
  const qc = useQueryClient();
  return (e?: Pick<TimeEntry, 'projectId' | 'taskId'>) => {
    void qc.invalidateQueries({ queryKey: all });
    if (e) invalidateTaskViews(qc, e.projectId, e.taskId);
  };
}

export function useTimer() {
  const invalidate = useInvalidate();
  return {
    start: useMutation({
      mutationFn: timeApi.start,
      onSuccess: invalidate,
      meta: { success: 'Timer started' },
    }),
    stop: useMutation({
      mutationFn: timeApi.stop,
      onSuccess: invalidate,
      meta: { success: 'Time logged' },
    }),
  };
}

export function useTimeEntryMutations() {
  const invalidate = useInvalidate();
  return {
    create: useMutation({
      mutationFn: ({ taskId, body }: { taskId: string; body: CreateTimeEntryBody }) =>
        timeApi.create(taskId, body),
      onSuccess: invalidate,
      meta: { success: 'Time entry added', silent: true },
    }),
    update: useMutation({
      mutationFn: ({ id, body }: { id: string; body: UpdateTimeEntryBody }) =>
        timeApi.update(id, body),
      onSuccess: invalidate,
      meta: { success: 'Time entry saved', silent: true },
    }),
    remove: useMutation({
      mutationFn: (e: TimeEntry) => timeApi.remove(e.id),
      onSuccess: (_r, e) => invalidate(e),
      meta: { success: 'Time entry deleted' },
    }),
  };
}
