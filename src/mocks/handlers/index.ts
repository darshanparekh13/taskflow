import type { MockRouter } from '../router';
import { registerAuth } from './auth';
import { registerMembers } from './members';
import { registerProjects } from './projects';
import { registerStages } from './stages';
import { registerUsers } from './users';

/** Each API_SPEC section 4.x registers its routes here. */
export function registerHandlers(router: MockRouter) {
  registerAuth(router); // 4.1
  registerUsers(router); // 4.2
  registerProjects(router); // 4.3
  registerMembers(router); // 4.4
  registerStages(router); // 4.5 + 4.6
}
