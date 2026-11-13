import { Reply, Send, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { MentionInput } from '@/components/MentionInput';
import { Button } from '@/components/ui/button';
import { extractMentions } from '@/features/tasks/utils';
import { useRealtime } from '@/lib/realtime';
import type { Message, UserSummary } from '@/types/api';
import { useMessageMutations, useTypingPing } from '../hooks';

interface Props {
  channelId: string;
  channelName: string;
  people: UserSummary[];
  replyTo: Message | null;
  onClearReply: () => void;
  canSend: boolean;
}

export function TypingIndicator({ channelId, meId }: { channelId: string; meId?: string }) {
  const [typing, setTyping] = useState<Record<string, { name: string; until: number }>>({});
  useRealtime('typing', ({ channelId: cid, user }) => {
    if (cid !== channelId || user.id === meId) return;
    setTyping((t) => ({ ...t, [user.id]: { name: user.name, until: Date.now() + 4000 } }));
  });
  // a new message from someone ends their typing state
  useRealtime('message.created', (m) => setTyping(({ [m.sender.id]: _gone, ...rest }) => rest));
  useEffect(() => {
    const t = setInterval(
      () =>
        setTyping((cur) =>
          Object.fromEntries(Object.entries(cur).filter(([, v]) => v.until > Date.now())),
        ),
      1000,
    );
    return () => clearInterval(t);
  }, []);
  const names = Object.values(typing).map((v) => v.name);
  return (
    <p className="h-5 px-4 text-xs text-muted-foreground" aria-live="polite">
      {names.length === 1 && `${names[0]} is typing…`}
      {names.length === 2 && `${names[0]} and ${names[1]} are typing…`}
      {names.length > 2 && 'Several people are typing…'}
    </p>
  );
}

export function Composer({
  channelId,
  channelName,
  people,
  replyTo,
  onClearReply,
  canSend,
}: Props) {
  const [body, setBody] = useState('');
  const { send } = useMessageMutations(channelId);
  const ping = useTypingPing(channelId);

  if (!canSend) {
    return (
      <p className="border-t px-4 py-3 text-sm text-muted-foreground">
        You have read-only access to messages.
      </p>
    );
  }
  const submit = () => {
    const text = body.trim();
    if (!text || send.isPending) return;
    send.mutate(
      {
        body: text,
        mentions: extractMentions(text, people),
        replyToMessageId: replyTo?.id ?? null,
      },
      {
        onSuccess: () => {
          setBody('');
          onClearReply();
        },
      },
    );
  };

  return (
    <div className="border-t p-3">
      {replyTo && (
        <div className="mb-2 flex items-center gap-2 rounded-md bg-muted px-3 py-1.5 text-xs">
          <Reply className="size-3.5" aria-hidden />
          <span className="truncate">
            Replying to <strong>{replyTo.sender.name}</strong>: {replyTo.body}
          </span>
          <Button
            variant="ghost"
            size="icon"
            className="ml-auto size-6"
            aria-label="Cancel reply"
            onClick={onClearReply}
          >
            <X />
          </Button>
        </div>
      )}
      <div className="flex items-end gap-2">
        <MentionInput
          className="flex-1"
          label={`Message ${channelName}`}
          placeholder={`Message ${channelName}… (Enter to send, Shift+Enter for a new line)`}
          value={body}
          people={people}
          onChange={(v) => {
            setBody(v);
            if (v) ping();
          }}
          onSubmit={submit}
          rows={1}
        />
        <Button
          size="icon"
          aria-label="Send message"
          disabled={!body.trim() || send.isPending}
          onClick={submit}
        >
          <Send />
        </Button>
      </div>
    </div>
  );
}
