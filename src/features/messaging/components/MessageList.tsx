import { useVirtualizer } from '@tanstack/react-virtual';
import { Loader2, MessageSquare } from 'lucide-react';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { ErrorState } from '@/components/ErrorState';
import { EmptyState } from '@/components/PageHeader';
import { Skeleton } from '@/components/ui/misc';
import type { Message } from '@/types/api';
import { flattenMessages } from '../cache';
import { useMarkRead, useMessages } from '../hooks';

const GROUP_GAP_MS = 5 * 60_000;

interface Props {
  channelId: string;
  /** Renders one row; `showHeader` is false for follow-ups from the same sender. */
  renderMessage: (m: Message, showHeader: boolean, replyTo?: Message) => React.ReactNode;
}

/**
 * Virtualized (long channels stay fast), newest at the bottom, infinite scroll upward with the
 * scroll position kept stable while older pages are prepended.
 */
export function MessageList({ channelId, renderMessage }: Props) {
  const q = useMessages(channelId);
  const messages = useMemo(() => flattenMessages(q.data), [q.data]);
  const byId = useMemo(() => new Map(messages.map((m) => [m.id, m])), [messages]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const atBottom = useRef(true);
  const anchor = useRef<string | null>(null); // first visible message before loading older ones
  const markRead = useMarkRead(channelId);
  const offset = q.hasNextPage ? 1 : 0;

  const v = useVirtualizer({
    count: messages.length + offset,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 56,
    overscan: 12,
    getItemKey: (i) => (i < offset ? 'loader' : messages[i - offset]!.id),
  });

  const last = messages.at(-1);
  // stick to the bottom on first load and on new messages (if already at the bottom)
  useLayoutEffect(() => {
    if (!last || !atBottom.current) return;
    v.scrollToIndex(messages.length + offset - 1, { align: 'end' });
    requestAnimationFrame(() => v.scrollToIndex(messages.length + offset - 1, { align: 'end' }));
  }, [last?.id]); // eslint-disable-line react-hooks/exhaustive-deps -- only when the newest message changes

  // keep position after older messages are prepended
  const first = messages[0]?.id;
  useLayoutEffect(() => {
    if (!anchor.current) return;
    const idx = messages.findIndex((m) => m.id === anchor.current);
    anchor.current = null;
    if (idx > 0) v.scrollToIndex(idx + offset, { align: 'start' });
  }, [first]); // eslint-disable-line react-hooks/exhaustive-deps -- only when older history arrives

  useEffect(() => {
    if (last && atBottom.current && document.visibilityState === 'visible') markRead(last.id);
  }, [last?.id]); // eslint-disable-line react-hooks/exhaustive-deps -- read pointer follows the newest message

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    if (atBottom.current && last) markRead(last.id);
    if (el.scrollTop < 150 && q.hasNextPage && !q.isFetchingNextPage) {
      anchor.current = messages[0]?.id ?? null;
      void q.fetchNextPage();
    }
  };

  if (q.error)
    return <ErrorState message="Could not load messages." onRetry={() => void q.refetch()} />;
  if (q.isLoading)
    return (
      <div className="flex-1 space-y-3 p-4">
        <Skeleton className="h-12" />
        <Skeleton className="h-12" />
        <Skeleton className="h-12" />
      </div>
    );
  if (!messages.length)
    return (
      <div className="flex flex-1 items-center justify-center">
        <EmptyState icon={MessageSquare} title="No messages yet" description="Say hello 👋" />
      </div>
    );

  return (
    <div
      ref={scrollRef}
      onScroll={onScroll}
      className="relative flex-1 overflow-y-auto"
      role="log"
      aria-label="Messages"
      aria-live="polite"
    >
      <div style={{ height: v.getTotalSize() }} className="relative w-full">
        {v.getVirtualItems().map((row) => {
          if (row.index < offset) {
            return (
              <div
                key={row.key}
                data-index={row.index}
                ref={v.measureElement}
                className="absolute left-0 top-0 flex w-full justify-center py-3 text-xs text-muted-foreground"
                style={{ transform: `translateY(${row.start}px)` }}
              >
                <Loader2 className="mr-2 size-4 animate-spin" aria-hidden /> Loading older messages…
              </div>
            );
          }
          const i = row.index - offset;
          const m = messages[i]!;
          const prev = messages[i - 1];
          const showHeader =
            !prev ||
            prev.sender.id !== m.sender.id ||
            Date.parse(m.createdAt) - Date.parse(prev.createdAt) > GROUP_GAP_MS ||
            !!m.replyToMessageId;
          return (
            <div
              key={row.key}
              data-index={row.index}
              ref={v.measureElement}
              className="absolute left-0 top-0 w-full"
              style={{ transform: `translateY(${row.start}px)` }}
            >
              {renderMessage(
                m,
                showHeader,
                m.replyToMessageId ? byId.get(m.replyToMessageId) : undefined,
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
