import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { applyServerErrors } from '@/lib/forms';
import type { Project } from '@/types/api';
import { useCreateProject, useUpdateProject } from '../hooks';
import {
  emptyProjectForm,
  projectFormSchema,
  projectToForm,
  toProjectBody,
  type ProjectForm,
} from '../schemas';
import { ProjectFormFields } from './ProjectFormFields';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Edit mode when set. */
  project?: Project;
}

const FIELDS = [
  'name',
  'key',
  'description',
  'startDate',
  'dueDate',
  'budget',
  'currency',
  'memberIds',
] as const;

export function ProjectFormDialog({ open, onOpenChange, project }: Props) {
  const navigate = useNavigate();
  const create = useCreateProject();
  const update = useUpdateProject(project?.id ?? '');
  const form = useForm<ProjectForm>({
    resolver: zodResolver(projectFormSchema),
    defaultValues: emptyProjectForm,
  });

  const { reset } = form; // stable; `form` is not (see CLAUDE.md)
  useEffect(() => {
    if (open) reset(project ? projectToForm(project) : emptyProjectForm);
  }, [open, project, reset]);

  const onError = (e: unknown) => applyServerErrors(e, form.setError, FIELDS);
  const submit = (v: ProjectForm) => {
    const { key: _k, memberIds: _m, ...body } = toProjectBody(v);
    if (project) update.mutate(body, { onSuccess: () => onOpenChange(false), onError });
    else
      create.mutate(toProjectBody(v), {
        onSuccess: (p) => {
          onOpenChange(false);
          navigate(`/projects/${p.id}`);
        },
        onError,
      });
  };
  const pending = create.isPending || update.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{project ? 'Edit project' : 'New project'}</DialogTitle>
          <DialogDescription>
            {project
              ? 'Update details, dates and budget.'
              : 'Projects start with To Do, In Progress, Review and Done stages.'}
          </DialogDescription>
        </DialogHeader>
        <form id="project-form" onSubmit={form.handleSubmit(submit)} noValidate>
          <ProjectFormFields form={form} mode={project ? 'edit' : 'create'} />
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="project-form" disabled={pending}>
            {pending ? 'Saving…' : project ? 'Save changes' : 'Create project'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
