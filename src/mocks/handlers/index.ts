import type { MockRouter } from '../router';
import { registerAuth } from './auth';
import { registerUsers } from './users';

/** Each API_SPEC section 4.x registers its routes here. */
export function registerHandlers(router: MockRouter) {
  registerAuth(router); // 4.1
  registerUsers(router); // 4.2
}
