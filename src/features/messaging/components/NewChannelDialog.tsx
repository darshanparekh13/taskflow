import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { UserPicker } from '@/components/UserPicker';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useCurrentUser } from '@/features/auth/hooks';
import { useAllUsers } from '@/features/users/hooks';
import { errorMessage } from '@/lib/queryClient';
import { cn } from '@/lib/utils';
import { useChannelMutations } from '../hooks';

function NewChannelForm({ onDone }: { onDone: () => void }) {
  const me = useCurrentUser();
  const users = useAllUsers();
  const navigate = useNavigate();
  const { create } = useChannelMutations();
  const [type, setType] = useState<'DIRECT' | 'GROUP'>('DIRECT');
  const [name, setName] = useState('');
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const people = (users.data ?? []).filter((u) => u.id !== me?.id);
  const valid =
    type === 'DIRECT' ? memberIds.length === 1 : name.trim().length > 0 && memberIds.length > 0;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    create.mutate(
      { type, memberIds, name: type === 'GROUP' ? name.trim() : null },
      {
        onSuccess: (c) => {
          onDone();
          navigate(`/messages/${c.id}`);
        },
      },
    );
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>New conversation</DialogTitle>
      </DialogHeader>
      <form id="new-channel" onSubmit={submit} className="grid gap-4">
        <div role="radiogroup" aria-label="Conversation type" className="grid grid-cols-2 gap-2">
          {(['DIRECT', 'GROUP'] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={type === t}
              onClick={() => {
                setType(t);
                setMemberIds([]);
              }}
              className={cn(
                'rounded-md border p-3 text-left text-sm hover:bg-muted',
                type === t && 'border-primary ring-1 ring-primary',
              )}
            >
              <span className="font-medium">{t === 'DIRECT' ? 'Direct message' : 'Group'}</span>
              <span className="block text-xs text-muted-foreground">
                {t === 'DIRECT' ? 'One other person' : 'Named, add anyone'}
              </span>
            </button>
          ))}
        </div>
        {type === 'GROUP' && (
          <div className="grid gap-1.5">
            <Label htmlFor="group-name">Group name</Label>
            <Input
              id="group-name"
              value={name}
              maxLength={60}
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
          </div>
        )}
        <div className="grid gap-1.5">
          <Label htmlFor="channel-people">{type === 'DIRECT' ? 'Person' : 'People'}</Label>
          <UserPicker
            id="channel-people"
            users={people}
            value={memberIds}
            onChange={setMemberIds}
            multiple={type === 'GROUP'}
            placeholder={type === 'DIRECT' ? 'Choose someone' : 'Add people'}
          />
        </div>
        {create.isError && (
          <p role="alert" className="text-sm text-destructive">
            {errorMessage(create.error)}
          </p>
        )}
      </form>
      <DialogFooter>
        <Button variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" form="new-channel" disabled={!valid || create.isPending}>
          {type === 'DIRECT' ? 'Open conversation' : 'Create group'}
        </Button>
      </DialogFooter>
    </>
  );
}

export function NewChannelDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <NewChannelForm onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
