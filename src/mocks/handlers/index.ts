import type { MockRouter } from '../router';
import { registerAuth } from './auth';
import { registerMembers } from './members';
import { registerProjects } from './projects';
import { registerStages } from './stages';
import { registerTaskActions } from './task-actions';
import { registerTaskChildren } from './task-children';
import { registerTasks } from './tasks';
import { registerUsers } from './users';

/** Each API_SPEC section 4.x registers its routes here. */
export function registerHandlers(router: MockRouter) {
  registerAuth(router); // 4.1
  registerUsers(router); // 4.2
  registerProjects(router); // 4.3
  registerMembers(router); // 4.4
  registerStages(router); // 4.5 + 4.6
  registerTasks(router); // 4.7
  registerTaskActions(router); // 4.7 (move, assignees, duplicate, bulk, /me/tasks)
  registerTaskChildren(router); // 4.8 + 4.9
}
