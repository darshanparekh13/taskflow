import type { Db } from '../db';
import { seedProjects } from './projects';
import { createRng } from './rng';
import { seedRoles, seedUsers } from './users';

export const SEED = 20261113;

/** Builds the whole demo dataset. Same seed → same ids/content; dates are relative to `now`. */
export function createSeed(now: Date): Omit<Db, 'version'> {
  const rng = createRng(SEED);
  const users = seedUsers(rng, now);
  return {
    users,
    roles: seedRoles(rng),
    sessions: [],
    resetTokens: [],
    ...seedProjects(rng, now, users),
  };
}
