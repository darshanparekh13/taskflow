import { ArrowLeft, MessagesSquare } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { EmptyState } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ChannelList } from '../components/ChannelList';
import { MessagePane } from '../components/MessagePane';
import { NewChannelDialog } from '../components/NewChannelDialog';

/** Slack-like layout. On phones the list and the conversation are separate screens. */
export function Component() {
  const { channelId } = useParams();
  const [creating, setCreating] = useState(false);
  return (
    <div className="-mx-4 -my-6 flex h-[calc(100dvh-3.5rem)] sm:-mx-6 lg:-mx-8">
      <aside className={cn('w-full shrink-0 border-r md:block md:w-72', channelId && 'hidden')}>
        <ChannelList onNew={() => setCreating(true)} />
      </aside>
      <div className={cn('min-w-0 flex-1 flex-col', channelId ? 'flex' : 'hidden md:flex')}>
        {channelId ? (
          <>
            <Button asChild variant="ghost" size="sm" className="m-2 w-fit md:hidden">
              <Link to="/messages">
                <ArrowLeft /> All conversations
              </Link>
            </Button>
            <MessagePane key={channelId} channelId={channelId} />
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center">
            <EmptyState
              icon={MessagesSquare}
              title="Pick a conversation"
              description="Choose a channel or direct message on the left, or start a new one."
              action={<Button onClick={() => setCreating(true)}>New conversation</Button>}
            />
          </div>
        )}
      </div>
      <NewChannelDialog open={creating} onOpenChange={setCreating} />
    </div>
  );
}
