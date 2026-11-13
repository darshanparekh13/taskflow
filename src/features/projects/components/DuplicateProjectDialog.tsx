import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { Project } from '@/types/api';
import { useDuplicateProject } from '../hooks';

interface Props {
  project: Project;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DuplicateProjectDialog({ project, open, onOpenChange }: Props) {
  const navigate = useNavigate();
  const duplicate = useDuplicateProject();
  const [name, setName] = useState('');
  const [includeTasks, setIncludeTasks] = useState(true);
  useEffect(() => {
    if (open) setName(`${project.name} (copy)`);
  }, [open, project.name]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    duplicate.mutate(
      { id: project.id, body: { name: name.trim(), includeTasks } },
      {
        onSuccess: (p) => {
          onOpenChange(false);
          navigate(`/projects/${p.id}`);
        },
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Duplicate project</DialogTitle>
          <DialogDescription>
            Copies stages, labels and members. You become the owner.
          </DialogDescription>
        </DialogHeader>
        <form id="dup-form" onSubmit={submit} className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="dup-name">Name</Label>
            <Input
              id="dup-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={!name.trim()}
              autoFocus
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={includeTasks} onCheckedChange={(v) => setIncludeTasks(v === true)} />
            Include tasks ({project.taskCount})
          </label>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="dup-form" disabled={!name.trim() || duplicate.isPending}>
            {duplicate.isPending ? 'Duplicating…' : 'Duplicate'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
