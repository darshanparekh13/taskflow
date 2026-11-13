import { X } from 'lucide-react';
import { useState } from 'react';
import { UserAvatar } from '@/components/UserAvatar';
import { UserPicker } from '@/components/UserPicker';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useCurrentUser } from '@/features/auth/hooks';
import { useAllUsers } from '@/features/users/hooks';
import type { Channel } from '@/types/api';
import { useChannelMutations } from '../hooks';

interface Props {
  channel: Channel;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ChannelMembersDialog({ channel, open, onOpenChange }: Props) {
  const me = useCurrentUser();
  const users = useAllUsers();
  const { addMember, removeMember } = useChannelMutations();
  const [pick, setPick] = useState<string[]>([]);
  const editable = channel.type === 'GROUP';
  const candidates = (users.data ?? []).filter((u) => !channel.members.some((m) => m.id === u.id));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Members</DialogTitle>
          <DialogDescription>
            {channel.type === 'PROJECT'
              ? 'Project channel members follow the project’s members.'
              : channel.type === 'DIRECT'
                ? 'Direct messages are between two people.'
                : 'Add or remove people from this group.'}
          </DialogDescription>
        </DialogHeader>
        {editable && (
          <div className="flex gap-2">
            <div className="flex-1">
              <UserPicker
                users={candidates}
                value={pick}
                onChange={setPick}
                multiple={false}
                placeholder="Add someone…"
              />
            </div>
            <Button
              disabled={!pick[0] || addMember.isPending}
              onClick={() =>
                pick[0] &&
                addMember.mutate(
                  { id: channel.id, userId: pick[0] },
                  { onSuccess: () => setPick([]) },
                )
              }
            >
              Add
            </Button>
          </div>
        )}
        <ul className="max-h-80 divide-y overflow-y-auto" aria-label="Channel members">
          {channel.members.map((m) => (
            <li key={m.id} className="flex items-center gap-3 py-2">
              <UserAvatar user={m} size="sm" decorative />
              <span className="flex-1 text-sm">
                {m.name}{' '}
                {m.id === me?.id && <span className="text-xs text-muted-foreground">(you)</span>}
              </span>
              {editable && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  aria-label={m.id === me?.id ? 'Leave group' : `Remove ${m.name}`}
                  onClick={() =>
                    removeMember.mutate(
                      { id: channel.id, userId: m.id },
                      { onSuccess: () => m.id === me?.id && onOpenChange(false) },
                    )
                  }
                >
                  <X />
                </Button>
              )}
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
