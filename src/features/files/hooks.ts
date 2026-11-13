import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { api } from '@/lib/apiClient';
import type { FileItem, ProjectFilesQuery, Success } from '@/types/api';

export interface UploadTarget {
  projectId?: string | null;
  taskId?: string | null;
}

const form = (file: File, target: UploadTarget = {}) => {
  const f = new FormData();
  f.set('file', file);
  if (target.projectId) f.set('projectId', target.projectId);
  if (target.taskId) f.set('taskId', target.taskId);
  return f;
};

export const filesApi = {
  upload: (file: File, target: UploadTarget, onProgress?: (pct: number) => void) =>
    api.upload<FileItem>('/files', form(file, target), onProgress),
  newVersion: (id: string, file: File, onProgress?: (pct: number) => void) =>
    api.upload<FileItem>(`/files/${id}/versions`, form(file), onProgress),
  project: (projectId: string, query: ProjectFilesQuery) =>
    api.getPage<FileItem>(`/projects/${projectId}/files`, query),
  task: (taskId: string) => api.get<FileItem[]>(`/tasks/${taskId}/files`),
  rename: (id: string, name: string) => api.patch<FileItem>(`/files/${id}`, { name }),
  remove: (id: string) => api.delete<Success>(`/files/${id}`),
  download: (id: string) => api.blob(`/files/${id}/download`),
};

const all = ['files'] as const;

export const useProjectFiles = (projectId: string | undefined, query: ProjectFilesQuery) =>
  useQuery({
    queryKey: [...all, 'project', projectId, query],
    queryFn: () => filesApi.project(projectId!, query),
    enabled: !!projectId,
    placeholderData: keepPreviousData,
  });

export const useTaskFiles = (taskId: string) =>
  useQuery({ queryKey: [...all, 'task', taskId], queryFn: () => filesApi.task(taskId) });

export function useFileMutations() {
  const qc = useQueryClient();
  const invalidate = (f?: Pick<FileItem, 'projectId' | 'taskId'>) => {
    void qc.invalidateQueries({ queryKey: all });
    // attachmentCount on tasks, project activity
    if (f?.projectId) void qc.invalidateQueries({ queryKey: ['projects', f.projectId] });
    if (f?.taskId) void qc.invalidateQueries({ queryKey: ['tasks', f.taskId] });
  };
  return {
    rename: useMutation({
      mutationFn: ({ id, name }: { id: string; name: string }) => filesApi.rename(id, name),
      onSuccess: invalidate,
      meta: { success: 'File renamed' },
    }),
    remove: useMutation({
      mutationFn: (f: FileItem) => filesApi.remove(f.id),
      onSuccess: (_r, f) => invalidate(f),
      meta: { success: 'File deleted' },
    }),
    invalidate,
  };
}

/** Authenticated download → object URL for <img>/<iframe> (revoked on unmount). */
export function useFileObjectUrl(file: FileItem | null) {
  const [state, setState] = useState<{ key: string | null; url: string | null; error: boolean }>({
    key: null,
    url: null,
    error: false,
  });
  const key = file ? `${file.id}:${file.version}` : null;
  const id = file?.id;
  useEffect(() => {
    if (!key || !id) return;
    let objectUrl: string | null = null;
    let cancelled = false;
    filesApi
      .download(id)
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setState({ key, url: objectUrl, error: false });
      })
      .catch(() => !cancelled && setState({ key, url: null, error: true }));
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [key, id]);
  // ignore results that belong to a previous file/version
  return state.key === key ? state : { key, url: null, error: false };
}

export async function downloadFile(file: Pick<FileItem, 'id' | 'name'>) {
  const blob = await filesApi.download(file.id);
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: file.name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
