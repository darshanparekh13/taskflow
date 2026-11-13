import { Copy, MoreHorizontal, Pencil, Settings } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useCan } from '@/features/auth/hooks';
import type { Project, ProjectRole } from '@/types/api';
import { DuplicateProjectDialog } from './DuplicateProjectDialog';
import { ProjectFormDialog } from './ProjectFormDialog';

/** Header menu. Archive/delete live in Settings → Danger zone (one implementation). */
export function ProjectActions({ project, role }: { project: Project; role: ProjectRole | null }) {
  const can = useCan();
  const [open, setOpen] = useState<'edit' | 'duplicate' | null>(null);
  const ctx = { projectRole: role };
  const canEdit = can('project.update', ctx);
  const canDuplicate = can('project.create');
  const canDelete = can('project.delete', ctx);
  if (!canEdit && !canDuplicate) return null;
  const close = (o: boolean) => !o && setOpen(null);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="icon" aria-label="Project actions">
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {canEdit && (
            <DropdownMenuItem onSelect={() => setOpen('edit')}>
              <Pencil /> Edit details
            </DropdownMenuItem>
          )}
          {canDuplicate && (
            <DropdownMenuItem onSelect={() => setOpen('duplicate')}>
              <Copy /> Duplicate
            </DropdownMenuItem>
          )}
          {(canEdit || canDelete) && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link to={`/projects/${project.id}/settings`}>
                  <Settings /> Archive or delete…
                </Link>
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <ProjectFormDialog open={open === 'edit'} onOpenChange={close} project={project} />
      <DuplicateProjectDialog open={open === 'duplicate'} onOpenChange={close} project={project} />
    </>
  );
}
