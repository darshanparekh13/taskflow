import { Play, Square } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useTask } from '@/features/tasks/hooks';
import { cn } from '@/lib/utils';
import type { Task, TimeEntry } from '@/types/api';
import { useMyTimer, useTimer } from '../hooks';

/** hh:mm:ss since `startedAt`, re-rendering every second. */
function useElapsed(startedAt: string | undefined) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!startedAt) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [startedAt]);
  if (!startedAt) return '00:00:00';
  const s = Math.max(0, Math.floor((now - Date.parse(startedAt)) / 1000));
  return [s / 3600, (s % 3600) / 60, s % 60]
    .map((n) => String(Math.floor(n)).padStart(2, '0'))
    .join(':');
}

/** Top bar: visible on every page while a timer runs (state comes from GET /me/timer). */
export function TimerIndicator() {
  const { data: running } = useMyTimer();
  const { data: task } = useTask(running?.taskId ?? null);
  const elapsed = useElapsed(running?.startedAt);
  const { stop } = useTimer();
  if (!running) return null;
  return (
    <div
      className="flex items-center gap-1 rounded-full border border-primary/40 bg-primary/5 py-0.5 pl-3 pr-0.5 text-sm"
      role="status"
      aria-label={`Timer running${task ? ` on ${task.key}` : ''}: ${elapsed}`}
    >
      <span className="size-2 animate-pulse rounded-full bg-destructive" aria-hidden />
      {task && (
        <Link
          to={`/projects/${task.projectId}/board?task=${task.id}`}
          className="hidden max-w-40 truncate font-medium hover:underline sm:inline"
        >
          {task.key}
        </Link>
      )}
      <span className="font-mono tabular-nums">{elapsed}</span>
      <Button
        size="icon"
        variant="ghost"
        className="size-7 rounded-full"
        aria-label="Stop timer"
        disabled={stop.isPending}
        onClick={() => stop.mutate(running.taskId)}
      >
        <Square className="fill-current" />
      </Button>
    </div>
  );
}

export function TimerButton({ task, disabled }: { task: Pick<Task, 'id'>; disabled?: boolean }) {
  const { data: running } = useMyTimer();
  const { start, stop } = useTimer();
  const mine: TimeEntry | null | undefined = running?.taskId === task.id ? running : null;
  const elapsed = useElapsed(mine?.startedAt);
  if (mine) {
    return (
      <Button
        variant="destructive"
        size="sm"
        onClick={() => stop.mutate(task.id)}
        disabled={stop.isPending}
      >
        <Square className="fill-current" /> Stop{' '}
        <span className="font-mono tabular-nums">{elapsed}</span>
      </Button>
    );
  }
  return (
    <Button
      variant="outline"
      size="sm"
      className={cn(running && 'border-dashed')}
      onClick={() => start.mutate(task.id)}
      disabled={disabled || start.isPending}
      title={running ? 'Starting here stops your other timer' : undefined}
    >
      <Play /> Start timer
    </Button>
  );
}
