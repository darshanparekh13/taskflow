import { BellOff, Hash, Lock, Plus } from 'lucide-react';
import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { SearchInput } from '@/components/SearchInput';
import { UserAvatar } from '@/components/UserAvatar';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/misc';
import { useCurrentUser } from '@/features/auth/hooks';
import { cn } from '@/lib/utils';
import type { Channel, ChannelType } from '@/types/api';
import { useChannels } from '../hooks';

const SECTIONS: [ChannelType, string][] = [
  ['PROJECT', 'Projects'],
  ['GROUP', 'Groups'],
  ['DIRECT', 'Direct messages'],
];

function ChannelIcon({ channel, meId }: { channel: Channel; meId?: string }) {
  if (channel.type === 'DIRECT') {
    const other = channel.members.find((m) => m.id !== meId) ?? channel.members[0]!;
    return <UserAvatar user={other} size="xs" decorative />;
  }
  return channel.type === 'PROJECT' ? (
    <Hash className="size-4 text-muted-foreground" aria-hidden />
  ) : (
    <Lock className="size-3.5 text-muted-foreground" aria-hidden />
  );
}

export function ChannelList({ onNew }: { onNew: () => void }) {
  const me = useCurrentUser();
  const { data, isLoading } = useChannels();
  const [q, setQ] = useState('');
  const shown = (data ?? []).filter((c) => (c.name ?? '').toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b p-3">
        <SearchInput label="Find a conversation" value={q} onChange={setQ} className="sm:w-full" />
        <Button size="icon" variant="outline" aria-label="New conversation" onClick={onNew}>
          <Plus />
        </Button>
      </div>
      <nav aria-label="Conversations" className="flex-1 overflow-y-auto p-2">
        {isLoading && <Skeleton className="h-64" />}
        {SECTIONS.map(([type, label]) => {
          const items = shown.filter((c) => c.type === type);
          if (!items.length) return null;
          return (
            <section key={type} className="mb-3">
              <h2 className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {label}
              </h2>
              <ul>
                {items.map((c) => (
                  <li key={c.id}>
                    <NavLink
                      to={`/messages/${c.id}`}
                      className={({ isActive }) =>
                        cn(
                          'flex h-9 items-center gap-2 rounded-md px-2 text-sm hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          isActive && 'bg-accent',
                          c.unreadCount > 0 && !c.isMuted && 'font-semibold',
                        )
                      }
                    >
                      <ChannelIcon channel={c} meId={me?.id} />
                      <span className="flex-1 truncate">{c.name}</span>
                      {c.isMuted && (
                        <BellOff className="size-3.5 text-muted-foreground" aria-label="Muted" />
                      )}
                      {c.unreadCount > 0 && (
                        <span
                          className={cn(
                            'rounded-full px-1.5 text-xs tabular-nums',
                            c.isMuted
                              ? 'bg-muted text-muted-foreground'
                              : 'bg-primary text-primary-foreground',
                          )}
                          aria-label={`${c.unreadCount} unread`}
                        >
                          {c.unreadCount}
                        </span>
                      )}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </nav>
    </div>
  );
}
