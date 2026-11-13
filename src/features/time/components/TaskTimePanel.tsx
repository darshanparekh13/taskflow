import { Plus } from 'lucide-react';
import { useState } from 'react';
import { ProgressBar } from '@/components/Badges';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/misc';
import { useCan } from '@/features/auth/hooks';
import { formatMinutes } from '@/lib/formatters';
import type { ProjectRole, Task } from '@/types/api';
import { useTaskTime } from '../hooks';
import { TimeEntryDialog } from './TimeEntryDialog';
import { TimeEntryList } from './TimeEntryList';
import { TimerButton } from './Timer';

export function TaskTimePanel({ task, role }: { task: Task; role: ProjectRole | null }) {
  const can = useCan();
  const { data, isLoading } = useTaskTime(task.id);
  const [adding, setAdding] = useState(false);
  const canLog = can('time.log', { projectRole: role });
  const pct = task.estimateMinutes
    ? Math.min(100, Math.round((task.loggedMinutes / task.estimateMinutes) * 100))
    : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-48 flex-1 text-sm">
          <p>
            <span className="font-semibold tabular-nums">{formatMinutes(task.loggedMinutes)}</span>{' '}
            logged
            {task.estimateMinutes ? ` of ${formatMinutes(task.estimateMinutes)} estimated` : ''}
          </p>
          {pct !== null && (
            <ProgressBar value={pct} label="Logged vs estimate" className="mt-1.5" />
          )}
        </div>
        {canLog && (
          <>
            <TimerButton task={task} />
            <Button size="sm" variant="outline" onClick={() => setAdding(true)}>
              <Plus /> Log time
            </Button>
          </>
        )}
      </div>
      {isLoading || !data ? (
        <Skeleton className="h-24" />
      ) : (
        <TimeEntryList entries={data} roleOf={() => role} />
      )}
      <TimeEntryDialog open={adding} onOpenChange={setAdding} task={task} />
    </div>
  );
}
