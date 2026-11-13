import { useSearchParams } from 'react-router-dom';
import { Dialog, DialogDescription, DialogTitle, SheetContent } from '@/components/ui/dialog';
import { TaskDetail } from './TaskDetail';

/** Opens the task in a side drawer when the URL has `?task=<id>` (shareable, back-button friendly). */
export function TaskDrawer() {
  const [params, setParams] = useSearchParams();
  const taskId = params.get('task');
  const close = () =>
    setParams((p) => {
      const next = new URLSearchParams(p);
      next.delete('task');
      return next;
    });

  return (
    <Dialog open={!!taskId} onOpenChange={(o) => !o && close()}>
      <SheetContent side="right" className="w-full overflow-y-auto p-6 sm:max-w-2xl">
        <DialogTitle className="sr-only">Task details</DialogTitle>
        <DialogDescription className="sr-only">View and edit the task</DialogDescription>
        {taskId && <TaskDetail taskId={taskId} onDeleted={close} />}
      </SheetContent>
    </Dialog>
  );
}
