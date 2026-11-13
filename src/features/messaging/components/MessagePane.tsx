import { Bell, BellOff, Hash, Lock, Users } from 'lucide-react';
import { useCallback, useState } from 'react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ErrorState } from '@/components/ErrorState';
import { AvatarStack } from '@/components/UserAvatar';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/misc';
import { useCan, useCurrentUser } from '@/features/auth/hooks';
import { useMyProjectRole } from '@/features/members/hooks';
import { useFocusedChannel } from '@/lib/realtime';
import type { Message } from '@/types/api';
import { useChannel, useChannelMutations, useMessageMutations } from '../hooks';
import { ChannelMembersDialog } from './ChannelMembersDialog';
import { Composer, TypingIndicator } from './Composer';
import { MessageItem } from './MessageItem';
import { MessageList } from './MessageList';

export function MessagePane({
  channelId,
  compactHeader,
}: {
  channelId: string;
  compactHeader?: boolean;
}) {
  const me = useCurrentUser();
  const can = useCan();
  const { data: channel, error, isLoading, refetch } = useChannel(channelId);
  const { role } = useMyProjectRole(channel?.projectId ?? '');
  const { update } = useChannelMutations();
  const { edit, remove, react } = useMessageMutations(channelId);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [deleting, setDeleting] = useState<Message | null>(null);
  const [members, setMembers] = useState(false);
  const canSend = can('message.send');
  useFocusedChannel(channelId);

  const renderMessage = useCallback(
    (m: Message, showHeader: boolean, reply?: Message) => (
      <MessageItem
        message={m}
        showHeader={showHeader}
        replyTo={reply}
        meId={me?.id}
        canReact={canSend}
        canDelete={can('message.delete', { projectRole: role, authorId: m.sender.id })}
        onReply={setReplyTo}
        onReact={(id, emoji) => react.mutate({ id, emoji })}
        onEdit={(id, body) => edit.mutate({ id, body })}
        onDelete={setDeleting}
      />
    ),
    [me?.id, canSend, can, role, react, edit],
  );

  if (error)
    return (
      <ErrorState message="Could not open this conversation." onRetry={() => void refetch()} />
    );
  if (isLoading || !channel) return <Skeleton className="m-4 h-64 flex-1" />;
  const Icon = channel.type === 'PROJECT' ? Hash : Lock;

  return (
    <section
      className="flex h-full min-h-0 flex-1 flex-col"
      aria-label={`Conversation: ${channel.name}`}
    >
      {!compactHeader && (
        <header className="flex items-center gap-2 border-b px-4 py-2.5">
          {channel.type !== 'DIRECT' && (
            <Icon className="size-4 text-muted-foreground" aria-hidden />
          )}
          <h2 className="truncate font-semibold">{channel.name}</h2>
          <span className="flex-1" />
          <button
            type="button"
            className="flex items-center gap-2 rounded-md px-2 py-1 text-sm text-muted-foreground hover:bg-muted"
            onClick={() => setMembers(true)}
            aria-label={`${channel.members.length} members`}
          >
            <AvatarStack users={channel.members} max={4} size="xs" />
            <Users className="size-4" aria-hidden /> {channel.members.length}
          </button>
          <Button
            variant="ghost"
            size="icon"
            aria-pressed={channel.isMuted}
            aria-label={channel.isMuted ? 'Unmute conversation' : 'Mute conversation'}
            onClick={() => update.mutate({ id: channel.id, body: { isMuted: !channel.isMuted } })}
          >
            {channel.isMuted ? <BellOff /> : <Bell />}
          </Button>
        </header>
      )}
      <MessageList key={channel.id} channelId={channel.id} renderMessage={renderMessage} />
      <TypingIndicator channelId={channel.id} meId={me?.id} />
      <Composer
        channelId={channel.id}
        channelName={channel.type === 'DIRECT' ? (channel.name ?? '') : `#${channel.name}`}
        people={channel.members.filter((p) => p.id !== me?.id)}
        replyTo={replyTo}
        onClearReply={() => setReplyTo(null)}
        canSend={canSend}
        projectId={channel.projectId}
      />
      <ChannelMembersDialog channel={channel} open={members} onOpenChange={setMembers} />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete this message?"
        description="Everyone in the conversation will see that it was deleted."
        confirmLabel="Delete"
        pending={remove.isPending}
        onConfirm={() =>
          deleting && remove.mutate(deleting.id, { onSuccess: () => setDeleting(null) })
        }
      />
    </section>
  );
}
