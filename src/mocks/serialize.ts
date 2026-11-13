import type { User, UserSummary } from '@/types/api';
import type { UserRecord } from './db';

export const toUser = ({ password: _p, deletedAt: _d, ...user }: UserRecord): User => user;

export const toUserSummary = (u: UserRecord): UserSummary => ({
  id: u.id,
  name: u.name,
  avatarUrl: u.avatarUrl,
  email: u.email,
});
