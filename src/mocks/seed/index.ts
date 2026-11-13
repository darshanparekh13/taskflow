import type { Db } from '../db';
import { seedMessages } from './messages';
import { seedProjects } from './projects';
import { createRng } from './rng';
import { seedTaskDetails } from './task-details';
import { seedTimeAndFiles } from './time-files';
import { seedUpdates } from './updates';
import { seedRoles, seedUsers } from './users';

export const SEED = 20261113;

/** Builds the whole demo dataset. Same seed → same ids/content; dates are relative to `now`. */
export function createSeed(now: Date): Omit<Db, 'version'> {
  const rng = createRng(SEED);
  const users = seedUsers(rng, now);
  const projects = seedProjects(rng, now, users);
  const membersOf = (projectId: string) =>
    projects.members
      .filter((m) => m.projectId === projectId && m.role !== 'VIEWER')
      .map((m) => m.userId);
  const details = seedTaskDetails(rng, now, projects.tasks, users, membersOf);
  const updates = seedUpdates(rng, now, { ...projects, ...details, users });
  const chat = seedMessages(rng, now, users, projects.channels);
  const channels = [...projects.channels, ...chat.channels];
  const timeFiles = seedTimeAndFiles(rng, now, {
    users,
    ...projects,
    messages: chat.messages,
    channels,
  });
  return {
    users,
    roles: seedRoles(rng),
    sessions: [],
    resetTokens: [],
    ...projects,
    ...details,
    statusUpdates: updates.statusUpdates,
    statusUpdateComments: updates.statusUpdateComments,
    notifications: [...details.notifications, ...updates.notifications],
    activity: [...projects.activity, ...updates.activity].sort((a, b) =>
      a.createdAt.localeCompare(b.createdAt),
    ),
    notificationPrefs: {},
    channels,
    messages: chat.messages,
    channelStates: chat.channelStates,
    ...timeFiles,
  };
}
