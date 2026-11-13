import type {
  ActivityAction,
  ActivityChange,
  ChannelType,
  EntityType,
  HealthStatus,
  NotificationPreferences,
  NotificationType,
  Reaction,
  Label,
  Project,
  ProjectRole,
  Role,
  Stage,
  Task,
  User,
} from '@/types/api';
import { clearBlobs } from './blobs';
import { createSeed } from './seed';

/**
 * Records are normalized (ids instead of nested objects) and carry `deletedAt` for soft delete;
 * serializers in serialize.ts turn them into API shapes with computed fields.
 */
type Soft = { deletedAt: string | null };

export type ProjectRecord = Omit<
  Project,
  'owner' | 'memberCount' | 'taskCount' | 'completedTaskCount' | 'progress' | 'isFavorite'
> &
  Soft & {
    ownerId: string;
    /** Last issued task number; keys are never reused (rule 2). */
    taskSeq: number;
  };

export interface MemberRecord extends Soft {
  id: string;
  projectId: string;
  userId: string;
  role: ProjectRole;
  joinedAt: string;
}

export type StageRecord = Omit<Stage, 'taskCount'> & Soft;
export type LabelRecord = Label & Soft;

export type TaskRecord = Omit<
  Task,
  | 'assignees'
  | 'reporter'
  | 'labels'
  | 'loggedMinutes'
  | 'subtaskCount'
  | 'completedSubtaskCount'
  | 'commentCount'
  | 'attachmentCount'
> &
  Soft & { assigneeIds: string[]; reporterId: string; labelIds: string[] };

export interface ChannelRecord {
  id: string;
  type: ChannelType;
  name: string | null;
  projectId: string | null;
  memberIds: string[];
  createdAt: string;
}

export interface SubtaskRecord extends Soft {
  id: string;
  taskId: string;
  title: string;
  isDone: boolean;
  assigneeId: string | null;
  order: number;
}

export interface CommentRecord extends Soft {
  id: string;
  taskId: string;
  authorId: string;
  body: string;
  mentions: string[];
  parentCommentId: string | null;
  editedAt: string | null;
  createdAt: string;
}

export interface NotificationRecord extends Soft {
  id: string;
  /** Recipient. */
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  entityType: EntityType;
  entityId: string;
  projectId: string | null;
  actorId: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface StatusUpdateRecord extends Soft {
  id: string;
  projectId: string;
  authorId: string;
  health: HealthStatus;
  title: string;
  summary: string;
  accomplishments: string[];
  blockers: string[];
  nextSteps: string[];
  progress: number;
  reactions: Reaction[];
  createdAt: string;
  updatedAt: string;
}

export interface StatusUpdateCommentRecord extends Soft {
  id: string;
  statusUpdateId: string;
  authorId: string;
  body: string;
  createdAt: string;
}

export interface MessageRecord {
  id: string;
  channelId: string;
  senderId: string;
  body: string;
  /** File ids (files arrive in Phase 6). */
  attachmentIds: string[];
  replyToMessageId: string | null;
  mentions: string[];
  reactions: Reaction[];
  editedAt: string | null;
  /** Tombstone: body/attachments are blanked when set (docs/API_SPEC_CHANGES.md #5). */
  deletedAt: string | null;
  createdAt: string;
}

export interface ChannelStateRecord {
  channelId: string;
  userId: string;
  lastReadAt: string | null;
  isMuted: boolean;
}

export interface TimeEntryRecord extends Soft {
  id: string;
  taskId: string;
  projectId: string;
  userId: string;
  startedAt: string;
  /** null while the timer runs. */
  endedAt: string | null;
  durationMinutes: number;
  description: string | null;
  isBillable: boolean;
  createdAt: string;
}

export interface FileVersion {
  version: number;
  /** Key in the blob store (IndexedDB); `seed:` keys are generated on demand. */
  blobKey: string;
  mimeType: string;
  sizeBytes: number;
  uploadedById: string;
  createdAt: string;
}

export interface FileRecord extends Soft {
  id: string;
  projectId: string | null;
  taskId: string | null;
  messageId: string | null;
  name: string;
  /** Oldest → newest; the last one is current. */
  versions: FileVersion[];
  createdAt: string;
}

export interface ActivityRecord {
  id: string;
  projectId: string | null;
  actorId: string;
  action: ActivityAction;
  entityType: EntityType;
  entityId: string;
  entityName: string;
  changes: ActivityChange[] | null;
  createdAt: string;
}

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
  projects: ProjectRecord[];
  members: MemberRecord[];
  favorites: { userId: string; projectId: string }[];
  stages: StageRecord[];
  labels: LabelRecord[];
  tasks: TaskRecord[];
  channels: ChannelRecord[];
  activity: ActivityRecord[];
  subtasks: SubtaskRecord[];
  comments: CommentRecord[];
  notifications: NotificationRecord[];
  statusUpdates: StatusUpdateRecord[];
  statusUpdateComments: StatusUpdateCommentRecord[];
  /** Only users who changed their preferences have an entry; defaults otherwise. */
  notificationPrefs: Record<string, NotificationPreferences>;
  messages: MessageRecord[];
  channelStates: ChannelStateRecord[];
  timeEntries: TimeEntryRecord[];
  files: FileRecord[];
}

/** Bump when the Db shape changes: stored data with another version is re-seeded. */
export const DB_VERSION = 6;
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
  void clearBlobs();
  db = fresh(now);
  saveDb();
  return db;
}

export const nowIso = () => new Date().toISOString();
