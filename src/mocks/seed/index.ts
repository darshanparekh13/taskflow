import type { Db } from '../db';
import { createRng } from './rng';
import { seedRoles, seedUsers } from './users';

export const SEED = 20261113;

/** Builds the whole demo dataset. Same seed → same ids/content; dates are relative to `now`. */
export function createSeed(now: Date): Omit<Db, 'version'> {
  const rng = createRng(SEED);
  return {
    users: seedUsers(rng, now),
    roles: seedRoles(rng),
    sessions: [],
    resetTokens: [],
  };
}
