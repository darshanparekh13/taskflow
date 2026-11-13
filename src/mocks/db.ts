import type { Role, User } from '@/types/api';
import { createSeed } from './seed';

export interface UserRecord extends User {
  password: string;
  deletedAt: string | null;
}
export interface RoleRecord extends Role {
  deletedAt: string | null;
}
export interface SessionRecord {
  refreshToken: string;
  userId: string;
  expiresAt: number;
}
export interface ResetTokenRecord {
  token: string;
  userId: string;
  expiresAt: number;
}

export interface Db {
  version: number;
  users: UserRecord[];
  roles: RoleRecord[];
  sessions: SessionRecord[];
  resetTokens: ResetTokenRecord[];
}

/** Bump when the Db shape changes: stored data with another version is re-seeded. */
export const DB_VERSION = 1;
const KEY = 'taskflow.mock.db';

let db: Db | null = null;

function load(): Db {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as Db) : null;
    if (parsed?.version === DB_VERSION) return parsed;
  } catch {
    // corrupt or unavailable storage: fall through to a fresh seed
  }
  return fresh(new Date());
}

const fresh = (now: Date): Db => ({ ...createSeed(now), version: DB_VERSION });

export function getDb(): Db {
  db ??= load();
  return db;
}

export function saveDb() {
  if (!db) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch (e) {
    console.warn('[mock] could not persist DB (storage full?)', e);
  }
}

/** "Reset demo data": fresh deterministic seed. */
export function resetDb(now = new Date()) {
  db = fresh(now);
  saveDb();
  return db;
}

export const nowIso = () => new Date().toISOString();
