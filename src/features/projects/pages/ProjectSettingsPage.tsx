import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useCan } from '@/features/auth/hooks';
import { LabelManager } from '@/features/stages/components/LabelManager';
import { StageManager } from '@/features/stages/components/StageManager';
import { ProjectFormDialog } from '../components/ProjectFormDialog';
import { useProjectContext } from '../context';
import { useArchiveProject, useDeleteProject } from '../hooks';

export function Component() {
  const { project, role } = useProjectContext();
  const can = useCan();
  const navigate = useNavigate();
  const archive = useArchiveProject();
  const remove = useDeleteProject();
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState<'archive' | 'delete' | null>(null);
  const ctx = { projectRole: role };
  const canUpdate = can('project.update', ctx);
  const canDelete = can('project.delete', ctx);

  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <Card>
        <CardHeader className="flex-row items-start justify-between gap-4 space-y-0">
          <div>
            <CardTitle>General</CardTitle>
            <CardDescription className="mt-1.5">
              Name, dates, budget, status and colour.
            </CardDescription>
          </div>
          {canUpdate && (
            <Button variant="outline" onClick={() => setEditing(true)}>
              Edit details
            </Button>
          )}
        </CardHeader>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Stages</CardTitle>
          <CardDescription>Board columns, left to right. Drag to reorder.</CardDescription>
        </CardHeader>
        <CardContent>
          <StageManager projectId={project.id} editable={can('stage.manage', ctx)} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Labels</CardTitle>
          <CardDescription>Tags for tasks in this project.</CardDescription>
        </CardHeader>
        <CardContent>
          <LabelManager
            projectId={project.id}
            canWrite={can('label.write', ctx)}
            canDelete={can('label.delete', ctx)}
          />
        </CardContent>
      </Card>

      {(canUpdate || canDelete) && (
        <Card className="border-destructive/40">
          <CardHeader>
            <CardTitle className="text-destructive">Danger zone</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {canUpdate && project.status !== 'ARCHIVED' && (
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-muted-foreground">
                  Archive: hide from active work, keep everything readable.
                </p>
                <Button variant="outline" onClick={() => setConfirm('archive')}>
                  Archive project
                </Button>
              </div>
            )}
            {canDelete && (
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-muted-foreground">
                  Delete: remove the project and all of its tasks.
                </p>
                <Button variant="destructive" onClick={() => setConfirm('delete')}>
                  Delete project
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <ProjectFormDialog open={editing} onOpenChange={setEditing} project={project} />
      <ConfirmDialog
        open={confirm === 'archive'}
        onOpenChange={(o) => !o && setConfirm(null)}
        destructive={false}
        title={`Archive ${project.name}?`}
        confirmLabel="Archive"
        pending={archive.isPending}
        onConfirm={() => archive.mutate(project.id, { onSuccess: () => setConfirm(null) })}
      />
      <ConfirmDialog
        open={confirm === 'delete'}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={`Delete ${project.name}?`}
        description="This cannot be undone."
        confirmLabel="Delete project"
        pending={remove.isPending}
        onConfirm={() =>
          remove.mutate(project.id, { onSuccess: () => navigate('/projects', { replace: true }) })
        }
      />
    </div>
  );
}
