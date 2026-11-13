import { useEffect, useState } from 'react';
import { UserPicker } from '@/components/UserPicker';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useAllUsers } from '@/features/users/hooks';
import { enumLabel } from '@/lib/formatters';
import { errorMessage } from '@/lib/queryClient';
import type { ProjectMember, ProjectRole } from '@/types/api';
import { useAddMember } from '../hooks';

interface Props {
  projectId: string;
  members: ProjectMember[];
  /** Roles the current user may grant (OWNER only for owners/admins). */
  grantable: ProjectRole[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AddMemberDialog({ projectId, members, grantable, open, onOpenChange }: Props) {
  const users = useAllUsers();
  const add = useAddMember(projectId);
  const [userIds, setUserIds] = useState<string[]>([]);
  const [role, setRole] = useState<ProjectRole>('CONTRIBUTOR');
  const { reset: resetAdd } = add; // stable bound method
  useEffect(() => {
    if (open) {
      setUserIds([]);
      setRole('CONTRIBUTOR');
      resetAdd();
    }
  }, [open, resetAdd]);
  const candidates = (users.data ?? []).filter((u) => !members.some((m) => m.user.id === u.id));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add member</DialogTitle>
          <DialogDescription>They will also join the project chat channel.</DialogDescription>
        </DialogHeader>
        <form
          id="add-member"
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (userIds[0])
              add.mutate({ userId: userIds[0], role }, { onSuccess: () => onOpenChange(false) });
          }}
        >
          <div className="grid gap-1.5">
            <Label htmlFor="member-user">Person</Label>
            <UserPicker
              id="member-user"
              users={candidates}
              value={userIds}
              onChange={setUserIds}
              multiple={false}
              placeholder="Choose a person"
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="member-role">Project role</Label>
            <Select value={role} onValueChange={(v) => setRole(v as ProjectRole)}>
              <SelectTrigger id="member-role">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {grantable.map((r) => (
                  <SelectItem key={r} value={r}>
                    {enumLabel(r)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {add.isError && (
            <p role="alert" className="text-sm text-destructive">
              {errorMessage(add.error)}
            </p>
          )}
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="add-member" disabled={!userIds.length || add.isPending}>
            Add member
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
