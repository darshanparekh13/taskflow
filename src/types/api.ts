/**
 * API contract types, mirrored 1:1 from API_SPEC.md (sections 1–4).
 * Enums are const arrays + union types so they can feed Zod (`z.enum(PRIORITIES)`) and selects.
 * Request/query types are derived from the endpoint tables; anything the spec leaves open is
 * recorded in docs/API_SPEC_CHANGES.md.
 */

// ───────────────────────────── 1. Conventions ─────────────────────────────

export const ERROR_CODES = [
  'VALIDATION_ERROR',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'NOT_FOUND',
  'CONFLICT',
  'RATE_LIMITED',
  'INTERNAL_ERROR',
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

export const ERROR_STATUS: Record<ErrorCode, number> = {
  VALIDATION_ERROR: 422,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  INTERNAL_ERROR: 500,
};

export interface FieldError {
  field: string;
  message: string;
}

export interface ErrorBody {
  code: ErrorCode;
  message: string;
  details?: FieldError[];
}

export interface PageMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

/** `warning` is the advisory WIP-limit message (business rule 4). */
export interface ResponseMeta extends Partial<PageMeta> {
  warning?: string;
}

export interface SuccessEnvelope<T> {
  data: T;
  meta?: ResponseMeta;
}

export interface ErrorEnvelope {
  error: ErrorBody;
}

export interface PageQuery {
  page?: number;
  pageSize?: number;
  sort?: string;
  q?: string;
}

export interface Success {
  success: true;
}

// ───────────────────────────── 2. Enums ─────────────────────────────

export const SYSTEM_ROLES = ['ADMIN', 'MANAGER', 'MEMBER', 'GUEST'] as const;
export type SystemRole = (typeof SYSTEM_ROLES)[number];

export const PROJECT_ROLES = ['OWNER', 'MANAGER', 'CONTRIBUTOR', 'VIEWER'] as const;
export type ProjectRole = (typeof PROJECT_ROLES)[number];

export const PROJECT_STATUSES = ['PLANNING', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'ARCHIVED'] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const HEALTH_STATUSES = ['ON_TRACK', 'AT_RISK', 'OFF_TRACK'] as const;
export type HealthStatus = (typeof HEALTH_STATUSES)[number];

export const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] as const;
export type Priority = (typeof PRIORITIES)[number];

export const TASK_TYPES = ['TASK', 'BUG', 'FEATURE', 'EPIC', 'MILESTONE'] as const;
export type TaskType = (typeof TASK_TYPES)[number];

export const STAGE_CATEGORIES = ['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE'] as const;
export type StageCategory = (typeof STAGE_CATEGORIES)[number];

export const CHANNEL_TYPES = ['PROJECT', 'GROUP', 'DIRECT'] as const;
export type ChannelType = (typeof CHANNEL_TYPES)[number];

export const NOTIFICATION_TYPES = [
  'TASK_ASSIGNED',
  'TASK_UPDATED',
  'COMMENT_MENTION',
  'STATUS_UPDATE',
  'MESSAGE',
  'DUE_SOON',
  'PROJECT_INVITE',
  'FILE_UPLOADED',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const ACTIVITY_ACTIONS = [
  'CREATED',
  'UPDATED',
  'DELETED',
  'MOVED',
  'ASSIGNED',
  'COMMENTED',
  'UPLOADED',
  'STATUS_CHANGED',
] as const;
export type ActivityAction = (typeof ACTIVITY_ACTIONS)[number];

export const ENTITY_TYPES = [
  'PROJECT',
  'STAGE',
  'TASK',
  'COMMENT',
  'FILE',
  'MEMBER',
  'TIME_ENTRY',
  'STATUS_UPDATE',
] as const;
export type EntityType = (typeof ENTITY_TYPES)[number];

// ───────────────────────────── 3. Object types ─────────────────────────────

export interface User {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  jobTitle: string | null;
  role: SystemRole;
  isActive: boolean;
  timezone: string;
  lastSeenAt: string | null;
  createdAt: string;
  updatedAt: string;
}
export interface UserSummary {
  id: string;
  name: string;
  avatarUrl: string | null;
  email: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface Permission {
  key: string;
  description: string;
}
export interface Role {
  id: string;
  name: string;
  description: string;
  isSystem: boolean;
  permissions: string[];
}

export interface Project {
  id: string;
  key: string;
  name: string;
  description: string | null;
  color: string;
  icon: string | null;
  status: ProjectStatus;
  health: HealthStatus;
  priority: Priority;
  startDate: string | null;
  dueDate: string | null;
  budget: number | null;
  currency: string | null;
  owner: UserSummary;
  memberCount: number;
  taskCount: number;
  completedTaskCount: number;
  /** 0-100, computed */
  progress: number;
  /** for current user */
  isFavorite: boolean;
  createdAt: string;
  updatedAt: string;
}
export interface ProjectMember {
  id: string;
  user: UserSummary;
  role: ProjectRole;
  joinedAt: string;
}

export interface Stage {
  id: string;
  projectId: string;
  name: string;
  color: string;
  category: StageCategory;
  order: number;
  wipLimit: number | null;
  taskCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Label {
  id: string;
  projectId: string;
  name: string;
  color: string;
}

export interface Task {
  id: string;
  projectId: string;
  stageId: string;
  parentTaskId: string | null;
  /** e.g. "WEB-42" */
  key: string;
  title: string;
  /** markdown */
  description: string | null;
  type: TaskType;
  priority: Priority;
  order: number;
  assignees: UserSummary[];
  reporter: UserSummary;
  labels: Label[];
  startDate: string | null;
  dueDate: string | null;
  estimateMinutes: number | null;
  loggedMinutes: number;
  storyPoints: number | null;
  subtaskCount: number;
  completedSubtaskCount: number;
  commentCount: number;
  attachmentCount: number;
  dependsOnTaskIds: string[];
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}
export interface Subtask {
  id: string;
  taskId: string;
  title: string;
  isDone: boolean;
  assignee: UserSummary | null;
  order: number;
}
export interface Comment {
  id: string;
  taskId: string;
  author: UserSummary;
  /** markdown */
  body: string;
  /** user ids */
  mentions: string[];
  parentCommentId: string | null;
  editedAt: string | null;
  createdAt: string;
}

export interface Reaction {
  emoji: string;
  userIds: string[];
}

export interface StatusUpdate {
  id: string;
  projectId: string;
  author: UserSummary;
  health: HealthStatus;
  title: string;
  /** markdown */
  summary: string;
  accomplishments: string[];
  blockers: string[];
  nextSteps: string[];
  progress: number;
  reactions: Reaction[];
  commentCount: number;
  createdAt: string;
  updatedAt: string;
}
export interface StatusUpdateComment {
  id: string;
  statusUpdateId: string;
  author: UserSummary;
  body: string;
  createdAt: string;
}

export interface Channel {
  id: string;
  type: ChannelType;
  name: string | null;
  projectId: string | null;
  members: UserSummary[];
  lastMessage: Message | null;
  unreadCount: number;
  isMuted: boolean;
  createdAt: string;
}
export interface Message {
  id: string;
  channelId: string;
  sender: UserSummary;
  body: string;
  attachments: FileItem[];
  replyToMessageId: string | null;
  mentions: string[];
  reactions: Reaction[];
  editedAt: string | null;
  deletedAt: string | null;
  createdAt: string;
}

export interface Notification {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  entityType: EntityType;
  entityId: string;
  projectId: string | null;
  actor: UserSummary | null;
  isRead: boolean;
  createdAt: string;
}

export interface ActivityChange {
  field: string;
  // Kept verbatim from the spec (`from: any; to: any`) by product decision.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  from: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  to: any;
}
export interface ActivityLog {
  id: string;
  projectId: string | null;
  actor: UserSummary;
  action: ActivityAction;
  entityType: EntityType;
  entityId: string;
  entityName: string;
  changes: ActivityChange[] | null;
  createdAt: string;
}

export interface TimeEntry {
  id: string;
  taskId: string;
  projectId: string;
  user: UserSummary;
  startedAt: string;
  endedAt: string | null;
  durationMinutes: number;
  description: string | null;
  isBillable: boolean;
  createdAt: string;
}

export interface FileItem {
  id: string;
  projectId: string | null;
  taskId: string | null;
  messageId: string | null;
  name: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
  thumbnailUrl: string | null;
  uploadedBy: UserSummary;
  version: number;
  createdAt: string;
}

export interface DashboardSummary {
  myOpenTasks: number;
  overdueTasks: number;
  dueThisWeek: number;
  activeProjects: number;
  tasksByStageCategory: { category: StageCategory; count: number }[];
  recentActivity: ActivityLog[];
  upcomingDeadlines: Task[];
  hoursLoggedThisWeek: number;
}

// ───────────────────────────── 4. Endpoint inputs/outputs ─────────────────────────────

// 4.1 Auth
export interface RegisterBody {
  name: string;
  email: string;
  password: string;
}
export interface LoginBody {
  email: string;
  password: string;
}
export interface AuthResult {
  user: User;
  tokens: AuthTokens;
}
export interface RefreshBody {
  refreshToken: string;
}
export interface ForgotPasswordBody {
  email: string;
}
export interface ResetPasswordBody {
  token: string;
  newPassword: string;
}
export interface UpdateMeBody {
  name?: string;
  avatarUrl?: string | null;
  jobTitle?: string | null;
  timezone?: string;
}
export interface ChangePasswordBody {
  currentPassword: string;
  newPassword: string;
}

// 4.2 Users, roles
export interface UsersQuery extends PageQuery {
  role?: SystemRole;
  isActive?: boolean;
}
export interface CreateUserBody {
  name: string;
  email: string;
  role: SystemRole;
  jobTitle?: string | null;
}
export interface UpdateUserBody {
  name?: string;
  role?: SystemRole;
  jobTitle?: string | null;
  isActive?: boolean;
}
export interface CreateRoleBody {
  name: string;
  description: string;
  permissions: string[];
}
export type UpdateRoleBody = Partial<CreateRoleBody>;

// 4.3 Projects
export interface ProjectsQuery extends PageQuery {
  status?: ProjectStatus;
  health?: HealthStatus;
  ownerId?: string;
  favorite?: boolean;
}
export interface CreateProjectBody {
  name: string;
  key: string;
  description?: string | null;
  color?: string;
  icon?: string | null;
  status?: ProjectStatus;
  priority?: Priority;
  startDate?: string | null;
  dueDate?: string | null;
  budget?: number | null;
  currency?: string | null;
  memberIds?: string[];
  templateId?: string;
}
/** "any Project field except id/key" – computed fields are ignored by the server. */
export type UpdateProjectBody = Partial<
  Pick<
    Project,
    | 'name'
    | 'description'
    | 'color'
    | 'icon'
    | 'status'
    | 'health'
    | 'priority'
    | 'startDate'
    | 'dueDate'
    | 'budget'
    | 'currency'
  >
>;
export interface FavoriteResult {
  isFavorite: boolean;
}
export interface DuplicateProjectBody {
  name: string;
  includeTasks: boolean;
}

// 4.4 Members
export interface AddMemberBody {
  userId: string;
  role: ProjectRole;
}
export interface UpdateMemberBody {
  role: ProjectRole;
}

// 4.5 Stages
export interface CreateStageBody {
  name: string;
  color?: string;
  category: StageCategory;
  wipLimit?: number | null;
}
export type UpdateStageBody = Partial<CreateStageBody>;
export interface ReorderStagesBody {
  stageIds: string[];
}

// 4.6 Labels
export interface CreateLabelBody {
  name: string;
  color: string;
}
export type UpdateLabelBody = Partial<CreateLabelBody>;

// 4.7 Tasks
export interface TaskFilters {
  q?: string;
  stageId?: string;
  assigneeId?: string;
  priority?: Priority;
  type?: TaskType;
  labelId?: string;
  dueFrom?: string;
  dueTo?: string;
  overdue?: boolean;
}
export type TasksQuery = TaskFilters & PageQuery;
export interface BoardStage extends Stage {
  tasks: Task[];
}
export interface Board {
  stages: BoardStage[];
}
export interface CreateTaskBody {
  title: string;
  stageId: string;
  description?: string | null;
  type?: TaskType;
  priority?: Priority;
  assigneeIds?: string[];
  labelIds?: string[];
  startDate?: string | null;
  dueDate?: string | null;
  estimateMinutes?: number | null;
  storyPoints?: number | null;
  parentTaskId?: string | null;
  dependsOnTaskIds?: string[];
}
/** "any Task field except id/key/projectId"; relations are sent as id arrays. */
export type UpdateTaskBody = Partial<
  Pick<
    Task,
    | 'title'
    | 'description'
    | 'type'
    | 'priority'
    | 'stageId'
    | 'parentTaskId'
    | 'startDate'
    | 'dueDate'
    | 'estimateMinutes'
    | 'storyPoints'
    | 'dependsOnTaskIds'
  > & { assigneeIds: string[]; labelIds: string[] }
>;
export interface MoveTaskBody {
  stageId: string;
  order: number;
}
export interface AddAssigneeBody {
  userId: string;
}
export const BULK_ACTIONS = ['MOVE', 'ASSIGN', 'SET_PRIORITY', 'DELETE'] as const;
export type BulkAction = (typeof BULK_ACTIONS)[number];
export type BulkTaskBody =
  | { taskIds: string[]; action: 'MOVE'; payload: { stageId: string } }
  | { taskIds: string[]; action: 'ASSIGN'; payload: { userId: string } }
  | { taskIds: string[]; action: 'SET_PRIORITY'; payload: { priority: Priority } }
  | { taskIds: string[]; action: 'DELETE'; payload: Record<string, never> };
export interface UpdatedCount {
  updated: number;
}
export interface MyTasksQuery {
  status?: 'open' | 'done';
  dueFrom?: string;
  dueTo?: string;
  page?: number;
  pageSize?: number;
}

// 4.8 Subtasks
export interface CreateSubtaskBody {
  title: string;
  assigneeId?: string | null;
}
export interface UpdateSubtaskBody {
  title?: string;
  isDone?: boolean;
  assigneeId?: string | null;
  order?: number;
}

// 4.9 Comments
export interface CreateCommentBody {
  body: string;
  mentions?: string[];
  parentCommentId?: string | null;
}
export interface UpdateCommentBody {
  body: string;
}

// 4.10 Status updates
export interface CreateStatusUpdateBody {
  health: HealthStatus;
  title: string;
  summary: string;
  accomplishments?: string[];
  blockers?: string[];
  nextSteps?: string[];
  progress?: number;
}
export type UpdateStatusUpdateBody = Partial<CreateStatusUpdateBody>;
export interface ReactionBody {
  emoji: string;
}
export interface CreateStatusUpdateCommentBody {
  body: string;
}

// 4.11 Messaging
export interface CreateChannelBody {
  type: 'GROUP' | 'DIRECT';
  name?: string | null;
  memberIds: string[];
}
export interface UpdateChannelBody {
  name?: string | null;
  isMuted?: boolean;
}
export interface ChannelMemberBody {
  userId: string;
}
export interface MessagesQuery {
  before?: string;
  limit?: number;
}
export interface CreateMessageBody {
  body: string;
  attachmentIds?: string[];
  replyToMessageId?: string | null;
  mentions?: string[];
}
export interface UpdateMessageBody {
  body: string;
}
export interface MarkReadBody {
  lastReadMessageId: string;
}
export interface UnreadResult {
  unreadCount: 0;
}

// 4.12 Notifications
export interface NotificationsQuery {
  isRead?: boolean;
  type?: NotificationType;
  page?: number;
  pageSize?: number;
}
export interface UnreadCount {
  count: number;
}
export type NotificationPreferences = Record<NotificationType, { inApp: boolean; email: boolean }>;

// 4.13 Activity
export interface ProjectActivityQuery {
  actorId?: string;
  entityType?: EntityType;
  action?: ActivityAction;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}

// 4.14 Time tracking
export interface CreateTimeEntryBody {
  startedAt: string;
  endedAt?: string | null;
  durationMinutes?: number;
  description?: string | null;
  isBillable?: boolean;
}
export type UpdateTimeEntryBody = Partial<CreateTimeEntryBody>;
export interface TimeEntriesQuery {
  projectId?: string;
  userId?: string;
  from?: string;
  to?: string;
  isBillable?: boolean;
  page?: number;
  pageSize?: number;
}

// 4.15 Files
export interface ProjectFilesQuery {
  q?: string;
  mimeType?: string;
  page?: number;
  pageSize?: number;
}
export interface RenameFileBody {
  name: string;
}

// 4.16 Reports
export interface ProjectSummaryReport {
  totalTasks: number;
  completed: number;
  overdue: number;
  avgCycleTimeDays: number;
  tasksByStage: { stageId: string; name: string; count: number }[];
  tasksByPriority: { priority: Priority; count: number }[];
  tasksByAssignee: { user: UserSummary; open: number; done: number }[];
}
export interface BurndownPoint {
  date: string;
  remaining: number;
  ideal: number;
}
export interface VelocityPoint {
  weekStart: string;
  completedTasks: number;
  completedPoints: number;
}
export interface WorkloadRow {
  user: UserSummary;
  openTasks: number;
  estimateMinutes: number;
  loggedMinutes: number;
}
export const TIME_GROUP_BY = ['user', 'project', 'task', 'day'] as const;
export type TimeGroupBy = (typeof TIME_GROUP_BY)[number];
export interface TimeReportRow {
  key: string;
  label: string;
  totalMinutes: number;
  billableMinutes: number;
}
export interface DateRangeQuery {
  from?: string;
  to?: string;
}
export interface WorkloadQuery extends DateRangeQuery {
  projectId?: string;
}
export interface TimeReportQuery extends DateRangeQuery {
  projectId?: string;
  userId?: string;
  groupBy?: TimeGroupBy;
}
export interface ExportQuery extends DateRangeQuery {
  type: string;
  projectId?: string;
  format?: 'csv' | 'xlsx';
}

// 4.17 Search
export const SEARCH_TYPES = ['project', 'task', 'user', 'file', 'message'] as const;
export type SearchType = (typeof SEARCH_TYPES)[number];
export interface SearchResult {
  projects: Project[];
  tasks: Task[];
  users: UserSummary[];
  files: FileItem[];
  messages: Message[];
}

// Realtime (§4.11 note): WebSocket `/ws` events; simulated in mock mode.
export type RealtimeEvent =
  | { type: 'message.created'; data: Message }
  | { type: 'message.updated'; data: Message }
  | { type: 'message.deleted'; data: { id: string; channelId: string } }
  | { type: 'typing'; data: { channelId: string; user: UserSummary } }
  | { type: 'notification.created'; data: Notification }
  | { type: 'task.updated'; data: Task }
  | { type: 'task.moved'; data: Task };
export type RealtimeEventType = RealtimeEvent['type'];
