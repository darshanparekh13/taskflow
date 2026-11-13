import { useState } from 'react';
import { errorMessage } from '@/lib/queryClient';
import type { FileItem } from '@/types/api';
import { filesApi, useFileMutations, type UploadTarget } from './hooks';

export interface UploadItem {
  key: string;
  name: string;
  size: number;
  pct: number;
  error?: string;
  done?: boolean;
}

/** Sequential uploads with per-file progress; finished items fade from the queue. */
export function useUploads(target: UploadTarget, onUploaded?: (f: FileItem) => void) {
  const [items, setItems] = useState<UploadItem[]>([]);
  const { invalidate } = useFileMutations();
  const patch = (key: string, p: Partial<UploadItem>) =>
    setItems((list) => list.map((i) => (i.key === key ? { ...i, ...p } : i)));

  const add = async (files: File[]) => {
    const queued = files.map((f, i) => ({
      key: `${Date.now()}-${i}-${f.name}`,
      name: f.name,
      size: f.size,
      pct: 0,
      file: f,
    }));
    setItems((list) => [...list, ...queued.map(({ file: _f, ...rest }) => rest)]);
    for (const q of queued) {
      try {
        const uploaded = await filesApi.upload(q.file, target, (pct) => patch(q.key, { pct }));
        patch(q.key, { done: true, pct: 100 });
        onUploaded?.(uploaded);
        invalidate(uploaded);
        setTimeout(() => setItems((list) => list.filter((i) => i.key !== q.key)), 1500);
      } catch (e) {
        patch(q.key, { error: errorMessage(e) });
      }
    }
  };
  return { items, add, busy: items.some((i) => !i.done && !i.error) };
}
