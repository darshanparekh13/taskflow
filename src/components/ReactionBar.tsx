import { SmilePlus } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import type { Reaction } from '@/types/api';

const QUICK = ['👍', '🎉', '❤️', '🚀', '👀', '😕'];

interface Props {
  reactions: Reaction[];
  meId?: string;
  onToggle: (emoji: string) => void;
  disabled?: boolean;
}

/** Emoji reactions (toggle). Shared by status updates and chat messages. */
export function ReactionBar({ reactions, meId, onToggle, disabled }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {reactions.map((r) => {
        const mine = !!meId && r.userIds.includes(meId);
        return (
          <button
            key={r.emoji}
            type="button"
            disabled={disabled}
            aria-pressed={mine}
            aria-label={`${r.emoji} ${r.userIds.length} reaction${r.userIds.length === 1 ? '' : 's'}${mine ? ', including you' : ''}`}
            onClick={() => onToggle(r.emoji)}
            className={cn(
              'inline-flex h-7 items-center gap-1 rounded-full border px-2 text-sm transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              mine && 'border-primary/50 bg-primary/10',
            )}
          >
            <span aria-hidden>{r.emoji}</span>
            <span className="text-xs tabular-nums">{r.userIds.length}</span>
          </button>
        );
      })}
      {!disabled && (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="size-7 rounded-full"
              aria-label="Add reaction"
            >
              <SmilePlus />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="flex w-auto gap-1 p-1.5">
            {QUICK.map((e) => (
              <button
                key={e}
                type="button"
                className="rounded p-1.5 text-lg hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={`React with ${e}`}
                onClick={() => {
                  onToggle(e);
                  setOpen(false);
                }}
              >
                {e}
              </button>
            ))}
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}
