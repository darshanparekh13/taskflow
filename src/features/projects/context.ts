import { useOutletContext } from 'react-router-dom';
import type { Project, ProjectRole } from '@/types/api';

export interface ProjectContext {
  project: Project;
  /** Signed-in user's role in this project (null for admins who are not members). */
  role: ProjectRole | null;
}

/** For pages rendered inside ProjectLayout (the project tabs). */
export const useProjectContext = () => useOutletContext<ProjectContext>();
