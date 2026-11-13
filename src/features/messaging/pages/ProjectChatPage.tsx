import { MessageSquare } from 'lucide-react';
import { EmptyState } from '@/components/PageHeader';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/misc';
import { useProjectContext } from '@/features/projects/context';
import { useChannels } from '../hooks';
import { MessagePane } from '../components/MessagePane';

export function Component() {
  const { project } = useProjectContext();
  const { data, isLoading } = useChannels();
  const channel = data?.find((c) => c.type === 'PROJECT' && c.projectId === project.id);
  if (isLoading) return <Skeleton className="h-[60vh]" />;
  if (!channel) {
    return (
      <EmptyState
        icon={MessageSquare}
        title="No access to this chat"
        description="Only project members can see the project channel."
      />
    );
  }
  return (
    <Card className="flex h-[calc(100dvh-16rem)] min-h-96 overflow-hidden">
      <MessagePane channelId={channel.id} />
    </Card>
  );
}
