import { useProjectContext } from '@/features/projects/context';
import { ProjectFileManager } from '../components/FileManager';

export function Component() {
  const { project, role } = useProjectContext();
  return <ProjectFileManager projectId={project.id} role={role} />;
}
