import type { MockRouter } from '../router';
import { registerAuth } from './auth';
import { registerFiles } from './files';
import { registerMembers } from './members';
import { registerMessaging } from './messaging';
import { registerNotifications } from './notifications';
import { registerProjects } from './projects';
import { registerReports } from './reports';
import { registerSearch } from './search';
import { registerStages } from './stages';
import { registerSystem } from './system';
import { registerStatusUpdates } from './status-updates';
import { registerTaskActions } from './task-actions';
import { registerTaskChildren } from './task-children';
import { registerTasks } from './tasks';
import { registerTime } from './time';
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
  registerStatusUpdates(router); // 4.10
  registerMessaging(router); // 4.11
  registerNotifications(router); // 4.12 + 4.13
  registerTime(router); // 4.14
  registerFiles(router); // 4.15
  registerReports(router); // 4.16
  registerSearch(router); // 4.17
  registerSystem(router); // mock-only dev controls
}
