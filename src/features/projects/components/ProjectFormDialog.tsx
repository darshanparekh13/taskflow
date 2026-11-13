import { zodResolver } from '@hookform/resolvers/zod';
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

function ProjectFormBody({ onOpenChange, project }: Omit<Props, 'open'>) {
  const navigate = useNavigate();
  const create = useCreateProject();
  const update = useUpdateProject(project?.id ?? '');
  const form = useForm<ProjectForm>({
    resolver: zodResolver(projectFormSchema),
    defaultValues: project ? projectToForm(project) : emptyProjectForm,
  });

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
    <>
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
    </>
  );
}

/** The form lives inside DialogContent, which Radix mounts fresh on every open: defaults are
 * correct from the first render (no reset-in-effect race that could wipe typed input). */
export function ProjectFormDialog({ open, ...props }: Props) {
  return (
    <Dialog open={open} onOpenChange={props.onOpenChange}>
      <DialogContent className="max-w-2xl">
        <ProjectFormBody {...props} />
      </DialogContent>
    </Dialog>
  );
}
