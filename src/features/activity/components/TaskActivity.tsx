import { useTaskActivity } from '../hooks';
import { ActivityTimeline } from './ActivityTimeline';

export function TaskActivity({ taskId }: { taskId: string }) {
  const feed = useTaskActivity(taskId);
  return (
    <ActivityTimeline
      {...feed}
      refetch={() => void feed.refetch()}
      fetchNextPage={() => void feed.fetchNextPage()}
    />
  );
}
