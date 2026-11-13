import { Paperclip, Reply, Send, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { MentionInput } from '@/components/MentionInput';
import { Button } from '@/components/ui/button';
import { UploadQueue } from '@/features/files/components/UploadQueue';
import { useUploads } from '@/features/files/useUploads';
import { extractMentions } from '@/features/tasks/utils';
import { ACCEPT_ATTR, checkFile } from '@/lib/files';
import { useRealtime } from '@/lib/realtime';
import type { FileItem, Message, UserSummary } from '@/types/api';
import { useMessageMutations, useTypingPing } from '../hooks';

interface Props {
  channelId: string;
  channelName: string;
  people: UserSummary[];
  replyTo: Message | null;
  onClearReply: () => void;
  canSend: boolean;
  projectId: string | null;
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
  projectId,
}: Props) {
  const [body, setBody] = useState('');
  const [pending, setPending] = useState<FileItem[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);
  const { send } = useMessageMutations(channelId);
  const ping = useTypingPing(channelId);
  // project channel files belong to the project; group/DM files only to the message
  const uploads = useUploads({ projectId }, (f) => setPending((p) => [...p, f]));

  if (!canSend) {
    return (
      <p className="border-t px-4 py-3 text-sm text-muted-foreground">
        You have read-only access to messages.
      </p>
    );
  }
  const ready = (body.trim() || pending.length > 0) && !uploads.busy && !send.isPending;
  const submit = () => {
    if (!ready) return;
    const text = body.trim() || `📎 ${pending.map((f) => f.name).join(', ')}`;
    send.mutate(
      {
        body: text,
        mentions: extractMentions(text, people),
        replyToMessageId: replyTo?.id ?? null,
        attachmentIds: pending.map((f) => f.id),
      },
      {
        onSuccess: () => {
          setBody('');
          setPending([]);
          onClearReply();
        },
      },
    );
  };
  const pick = (list: FileList | null) => {
    const ok = [...(list ?? [])].filter((f) => {
      const problem = checkFile(f);
      if (problem) toast.error(`${f.name}: ${problem}`);
      return !problem;
    });
    if (ok.length) void uploads.add(ok);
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
      <UploadQueue items={uploads.items.filter((i) => !i.done)} />
      {pending.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-2" aria-label="Attachments to send">
          {pending.map((f) => (
            <li
              key={f.id}
              className="flex items-center gap-1 rounded-md border bg-muted/50 py-1 pl-2 pr-1 text-xs"
            >
              <Paperclip className="size-3" aria-hidden />{' '}
              <span className="max-w-40 truncate">{f.name}</span>
              <Button
                variant="ghost"
                size="icon"
                className="size-5"
                aria-label={`Remove ${f.name}`}
                onClick={() => setPending((p) => p.filter((x) => x.id !== f.id))}
              >
                <X />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-end gap-2">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Attach files"
          onClick={() => fileInput.current?.click()}
        >
          <Paperclip />
        </Button>
        <input
          ref={fileInput}
          type="file"
          multiple
          accept={ACCEPT_ATTR}
          className="hidden"
          onChange={(e) => {
            pick(e.target.files);
            e.target.value = '';
          }}
        />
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
        <Button size="icon" aria-label="Send message" disabled={!ready} onClick={submit}>
          <Send />
        </Button>
      </div>
    </div>
  );
}
