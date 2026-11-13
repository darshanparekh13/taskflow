import {
  AtSign,
  Bell,
  CalendarClock,
  FileUp,
  Megaphone,
  MessageSquare,
  Pencil,
  UserPlus,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { formatRelative } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import type { Notification, NotificationType } from '@/types/api';
import { notificationHref } from '../utils';
import { useNotificationActions } from '../hooks';

const ICON: Record<NotificationType, LucideIcon> = {
  TASK_ASSIGNED: UserPlus,
  TASK_UPDATED: Pencil,
  COMMENT_MENTION: AtSign,
  STATUS_UPDATE: Megaphone,
  MESSAGE: MessageSquare,
  DUE_SOON: CalendarClock,
  PROJECT_INVITE: Bell,
  FILE_UPLOADED: FileUp,
};

export function NotificationItem({
  n,
  compact,
  onNavigate,
}: {
  n: Notification;
  compact?: boolean;
  onNavigate?: () => void;
}) {
  const navigate = useNavigate();
  const { markRead, remove } = useNotificationActions();
  const Icon = ICON[n.type];
  const open = () => {
    if (!n.isRead) markRead.mutate(n.id);
    onNavigate?.();
    navigate(notificationHref(n));
  };
  return (
    <li
      className={cn(
        'group relative flex gap-3 px-3 py-2.5 hover:bg-muted/60',
        !n.isRead && 'bg-primary/5',
      )}
    >
      <span
        className={cn(
          'mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full',
          n.isRead ? 'bg-muted text-muted-foreground' : 'bg-primary/10 text-primary',
        )}
      >
        <Icon className="size-4" aria-hidden />
      </span>
      <button
        type="button"
        onClick={open}
        className="min-w-0 flex-1 text-left after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring"
      >
        <p className={cn('text-sm', !n.isRead && 'font-medium')}>
          {n.title}
          {!n.isRead && <span className="sr-only"> (unread)</span>}
        </p>
        <p
          className={cn('text-xs text-muted-foreground', compact ? 'line-clamp-1' : 'line-clamp-2')}
        >
          {n.body}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">{formatRelative(n.createdAt)}</p>
      </button>
      {!n.isRead && <span className="mt-2 size-2 shrink-0 rounded-full bg-primary" aria-hidden />}
      {!compact && (
        <Button
          variant="ghost"
          size="icon"
          className="relative z-10 size-7 opacity-0 focus-visible:opacity-100 group-hover:opacity-100"
          aria-label="Delete notification"
          onClick={() => remove.mutate(n.id)}
        >
          <X />
        </Button>
      )}
    </li>
  );
}
