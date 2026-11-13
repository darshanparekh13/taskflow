# TaskFlow – API Specification v1

Contract between the frontend (mock service layer) and the real backend.
Frontend is built against this document; backend must match it exactly.

---

## 1. Conventions

- **Base URL:** `/api/v1`
- **Format:** JSON, UTF-8. Dates are ISO‑8601 UTC strings (`2026-11-13T10:00:00Z`). Date-only fields use `YYYY-MM-DD`.
- **IDs:** string UUIDs.
- **Auth:** `Authorization: Bearer <accessToken>`. Access token 15 min, refresh token 7 days.
- **Pagination (list endpoints):** query `page` (default 1), `pageSize` (default 20, max 100), `sort` (e.g. `createdAt:desc`), `q` (search text).
- **Success envelope:**
```json
{ "data": <payload>, "meta": { "page": 1, "pageSize": 20, "total": 134, "totalPages": 7 } }
```
`meta` only on paginated lists.
- **Error envelope:**
```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Human readable", "details": [{ "field": "name", "message": "Required" }] } }
```
- **Error codes:** `VALIDATION_ERROR` 422, `UNAUTHENTICATED` 401, `FORBIDDEN` 403, `NOT_FOUND` 404, `CONFLICT` 409, `RATE_LIMITED` 429, `INTERNAL_ERROR` 500.
- **Soft delete:** DELETE sets `deletedAt`; deleted rows are never returned in lists.
- **Audit:** every create/update/delete on projects, stages, tasks, members, files writes an `ActivityLog` row.

---

## 2. Enums

| Enum | Values |
|---|---|
| `SystemRole` | `ADMIN`, `MANAGER`, `MEMBER`, `GUEST` |
| `ProjectRole` | `OWNER`, `MANAGER`, `CONTRIBUTOR`, `VIEWER` |
| `ProjectStatus` | `PLANNING`, `ACTIVE`, `ON_HOLD`, `COMPLETED`, `ARCHIVED` |
| `HealthStatus` | `ON_TRACK`, `AT_RISK`, `OFF_TRACK` |
| `Priority` | `LOW`, `MEDIUM`, `HIGH`, `URGENT` |
| `TaskType` | `TASK`, `BUG`, `FEATURE`, `EPIC`, `MILESTONE` |
| `StageCategory` | `TODO`, `IN_PROGRESS`, `REVIEW`, `DONE` (used for reporting) |
| `ChannelType` | `PROJECT`, `GROUP`, `DIRECT` |
| `NotificationType` | `TASK_ASSIGNED`, `TASK_UPDATED`, `COMMENT_MENTION`, `STATUS_UPDATE`, `MESSAGE`, `DUE_SOON`, `PROJECT_INVITE`, `FILE_UPLOADED` |
| `ActivityAction` | `CREATED`, `UPDATED`, `DELETED`, `MOVED`, `ASSIGNED`, `COMMENTED`, `UPLOADED`, `STATUS_CHANGED` |
| `EntityType` | `PROJECT`, `STAGE`, `TASK`, `COMMENT`, `FILE`, `MEMBER`, `TIME_ENTRY`, `STATUS_UPDATE` |

---

## 3. Object Types (TypeScript)

```ts
interface User {
  id: string; email: string; name: string; avatarUrl: string | null;
  jobTitle: string | null; role: SystemRole; isActive: boolean;
  timezone: string; lastSeenAt: string | null; createdAt: string; updatedAt: string;
}
interface UserSummary { id: string; name: string; avatarUrl: string | null; email: string; }

interface AuthTokens { accessToken: string; refreshToken: string; expiresIn: number; }

interface Permission { key: string; description: string; }           // e.g. "project.create", "task.delete"
interface Role { id: string; name: string; description: string; isSystem: boolean; permissions: string[]; }

interface Project {
  id: string; key: string;                 // short code e.g. "WEB"
  name: string; description: string | null; color: string; icon: string | null;
  status: ProjectStatus; health: HealthStatus; priority: Priority;
  startDate: string | null; dueDate: string | null; budget: number | null; currency: string | null;
  owner: UserSummary; memberCount: number; taskCount: number; completedTaskCount: number;
  progress: number;                        // 0-100, computed
  isFavorite: boolean;                     // for current user
  createdAt: string; updatedAt: string;
}
interface ProjectMember { id: string; user: UserSummary; role: ProjectRole; joinedAt: string; }

interface Stage {
  id: string; projectId: string; name: string; color: string;
  category: StageCategory; order: number; wipLimit: number | null;
  taskCount: number; createdAt: string; updatedAt: string;
}

interface Label { id: string; projectId: string; name: string; color: string; }

interface Task {
  id: string; projectId: string; stageId: string; parentTaskId: string | null;
  key: string;                             // e.g. "WEB-42"
  title: string; description: string | null;   // markdown
  type: TaskType; priority: Priority; order: number;
  assignees: UserSummary[]; reporter: UserSummary; labels: Label[];
  startDate: string | null; dueDate: string | null;
  estimateMinutes: number | null; loggedMinutes: number;
  storyPoints: number | null;
  subtaskCount: number; completedSubtaskCount: number;
  commentCount: number; attachmentCount: number;
  dependsOnTaskIds: string[];
  completedAt: string | null; createdAt: string; updatedAt: string;
}
interface Subtask { id: string; taskId: string; title: string; isDone: boolean; assignee: UserSummary | null; order: number; }
interface Comment {
  id: string; taskId: string; author: UserSummary; body: string;     // markdown
  mentions: string[];                      // user ids
  parentCommentId: string | null; editedAt: string | null; createdAt: string;
}

interface StatusUpdate {
  id: string; projectId: string; author: UserSummary;
  health: HealthStatus; title: string; summary: string;            // markdown
  accomplishments: string[]; blockers: string[]; nextSteps: string[];
  progress: number; reactions: { emoji: string; userIds: string[] }[];
  commentCount: number; createdAt: string; updatedAt: string;
}
interface StatusUpdateComment { id: string; statusUpdateId: string; author: UserSummary; body: string; createdAt: string; }

interface Channel {
  id: string; type: ChannelType; name: string | null; projectId: string | null;
  members: UserSummary[]; lastMessage: Message | null; unreadCount: number;
  isMuted: boolean; createdAt: string;
}
interface Message {
  id: string; channelId: string; sender: UserSummary; body: string;
  attachments: FileItem[]; replyToMessageId: string | null; mentions: string[];
  reactions: { emoji: string; userIds: string[] }[];
  editedAt: string | null; deletedAt: string | null; createdAt: string;
}

interface Notification {
  id: string; type: NotificationType; title: string; body: string;
  entityType: EntityType; entityId: string; projectId: string | null;
  actor: UserSummary | null; isRead: boolean; createdAt: string;
}
interface ActivityLog {
  id: string; projectId: string | null; actor: UserSummary; action: ActivityAction;
  entityType: EntityType; entityId: string; entityName: string;
  changes: { field: string; from: any; to: any }[] | null; createdAt: string;
}

interface TimeEntry {
  id: string; taskId: string; projectId: string; user: UserSummary;
  startedAt: string; endedAt: string | null; durationMinutes: number;
  description: string | null; isBillable: boolean; createdAt: string;
}

interface FileItem {
  id: string; projectId: string | null; taskId: string | null; messageId: string | null;
  name: string; mimeType: string; sizeBytes: number; url: string; thumbnailUrl: string | null;
  uploadedBy: UserSummary; version: number; createdAt: string;
}

interface DashboardSummary {
  myOpenTasks: number; overdueTasks: number; dueThisWeek: number; activeProjects: number;
  tasksByStageCategory: { category: StageCategory; count: number }[];
  recentActivity: ActivityLog[]; upcomingDeadlines: Task[];
  hoursLoggedThisWeek: number;
}
```

---

## 4. Endpoints

Legend: 🔓 public · 🔒 any authenticated user · 🛡 needs permission (project role or system role). `Req` = request body, `Res` = `data` payload.

### 4.1 Auth

| Method | Path | Auth | Req | Res |
|---|---|---|---|---|
| POST | `/auth/register` | 🔓 | `{ name, email, password }` | `{ user: User, tokens: AuthTokens }` |
| POST | `/auth/login` | 🔓 | `{ email, password }` | `{ user: User, tokens: AuthTokens }` |
| POST | `/auth/refresh` | 🔓 | `{ refreshToken }` | `AuthTokens` |
| POST | `/auth/logout` | 🔒 | `{ refreshToken }` | `{ success: true }` |
| POST | `/auth/forgot-password` | 🔓 | `{ email }` | `{ success: true }` |
| POST | `/auth/reset-password` | 🔓 | `{ token, newPassword }` | `{ success: true }` |
| GET | `/auth/me` | 🔒 | – | `User` |
| PATCH | `/auth/me` | 🔒 | `{ name?, avatarUrl?, jobTitle?, timezone? }` | `User` |
| POST | `/auth/change-password` | 🔒 | `{ currentPassword, newPassword }` | `{ success: true }` |

### 4.2 Users, Roles & Permissions

| Method | Path | Auth | Req | Res |
|---|---|---|---|---|
| GET | `/users` | 🔒 | query `q, role, isActive, page, pageSize` | `User[]` (paginated) |
| POST | `/users` | 🛡 `user.create` | `{ name, email, role, jobTitle? }` | `User` |
| GET | `/users/:id` | 🔒 | – | `User` |
| PATCH | `/users/:id` | 🛡 `user.update` | `{ name?, role?, jobTitle?, isActive? }` | `User` |
| DELETE | `/users/:id` | 🛡 `user.delete` | – | `{ success: true }` |
| GET | `/roles` | 🛡 `role.read` | – | `Role[]` |
| POST | `/roles` | 🛡 `role.manage` | `{ name, description, permissions: string[] }` | `Role` |
| PATCH | `/roles/:id` | 🛡 `role.manage` | `{ name?, description?, permissions? }` | `Role` |
| DELETE | `/roles/:id` | 🛡 `role.manage` | – | `{ success: true }` |
| GET | `/permissions` | 🛡 `role.read` | – | `Permission[]` |

### 4.3 Projects

| Method | Path | Auth | Req | Res |
|---|---|---|---|---|
| GET | `/projects` | 🔒 | query `q, status, health, ownerId, favorite, page, pageSize, sort` | `Project[]` (paginated) |
| POST | `/projects` | 🛡 `project.create` | `{ name, key, description?, color?, icon?, status?, priority?, startDate?, dueDate?, budget?, currency?, memberIds?: string[], templateId?: string }` | `Project` (creates 4 default stages if no template) |
| GET | `/projects/:projectId` | 🔒 member | – | `Project` |
| PATCH | `/projects/:projectId` | 🛡 `OWNER/MANAGER` | any Project field except id/key | `Project` |
| DELETE | `/projects/:projectId` | 🛡 `OWNER` | – | `{ success: true }` |
| POST | `/projects/:projectId/favorite` | 🔒 | – | `{ isFavorite: true }` |
| DELETE | `/projects/:projectId/favorite` | 🔒 | – | `{ isFavorite: false }` |
| POST | `/projects/:projectId/archive` | 🛡 `OWNER/MANAGER` | – | `Project` |
| POST | `/projects/:projectId/duplicate` | 🛡 `project.create` | `{ name, includeTasks: boolean }` | `Project` |

### 4.4 Project Members

| Method | Path | Auth | Req | Res |
|---|---|---|---|---|
| GET | `/projects/:projectId/members` | 🔒 member | – | `ProjectMember[]` |
| POST | `/projects/:projectId/members` | 🛡 `OWNER/MANAGER` | `{ userId, role }` | `ProjectMember` |
| PATCH | `/projects/:projectId/members/:memberId` | 🛡 `OWNER/MANAGER` | `{ role }` | `ProjectMember` |
| DELETE | `/projects/:projectId/members/:memberId` | 🛡 `OWNER/MANAGER` | – | `{ success: true }` |

### 4.5 Stages (board columns)

| Method | Path | Auth | Req | Res |
|---|---|---|---|---|
| GET | `/projects/:projectId/stages` | 🔒 member | – | `Stage[]` ordered by `order` |
| POST | `/projects/:projectId/stages` | 🛡 `OWNER/MANAGER` | `{ name, color?, category, wipLimit? }` | `Stage` (appended at end) |
| PATCH | `/stages/:stageId` | 🛡 `OWNER/MANAGER` | `{ name?, color?, category?, wipLimit? }` | `Stage` |
| PUT | `/projects/:projectId/stages/reorder` | 🛡 `OWNER/MANAGER` | `{ stageIds: string[] }` | `Stage[]` |
| DELETE | `/stages/:stageId` | 🛡 `OWNER/MANAGER` | query `moveTasksTo=<stageId>` (required if stage has tasks) | `{ success: true }` |

### 4.6 Labels

| Method | Path | Auth | Req | Res |
|---|---|---|---|---|
| GET | `/projects/:projectId/labels` | 🔒 member | – | `Label[]` |
| POST | `/projects/:projectId/labels` | 🛡 `CONTRIBUTOR+` | `{ name, color }` | `Label` |
| PATCH | `/labels/:labelId` | 🛡 `CONTRIBUTOR+` | `{ name?, color? }` | `Label` |
| DELETE | `/labels/:labelId` | 🛡 `MANAGER+` | – | `{ success: true }` |

### 4.7 Tasks

| Method | Path | Auth | Req | Res |
|---|---|---|---|---|
| GET | `/projects/:projectId/tasks` | 🔒 member | query `q, stageId, assigneeId, priority, type, labelId, dueFrom, dueTo, overdue, page, pageSize, sort` | `Task[]` (paginated) |
| GET | `/projects/:projectId/board` | 🔒 member | query same filters (no paging) | `{ stages: (Stage & { tasks: Task[] })[] }` |
| POST | `/projects/:projectId/tasks` | 🛡 `CONTRIBUTOR+` | `{ title, stageId, description?, type?, priority?, assigneeIds?, labelIds?, startDate?, dueDate?, estimateMinutes?, storyPoints?, parentTaskId?, dependsOnTaskIds? }` | `Task` |
| GET | `/tasks/:taskId` | 🔒 member | – | `Task` |
| PATCH | `/tasks/:taskId` | 🛡 `CONTRIBUTOR+` | any Task field except id/key/projectId | `Task` |
| PATCH | `/tasks/:taskId/move` | 🛡 `CONTRIBUTOR+` | `{ stageId, order }` (re-orders siblings server-side) | `Task` |
| POST | `/tasks/:taskId/assignees` | 🛡 `CONTRIBUTOR+` | `{ userId }` | `Task` |
| DELETE | `/tasks/:taskId/assignees/:userId` | 🛡 `CONTRIBUTOR+` | – | `Task` |
| POST | `/tasks/:taskId/duplicate` | 🛡 `CONTRIBUTOR+` | – | `Task` |
| DELETE | `/tasks/:taskId` | 🛡 `MANAGER+` | – | `{ success: true }` |
| POST | `/tasks/bulk` | 🛡 `CONTRIBUTOR+` | `{ taskIds: string[], action: "MOVE"\|"ASSIGN"\|"SET_PRIORITY"\|"DELETE", payload: object }` | `{ updated: number }` |
| GET | `/me/tasks` | 🔒 | query `status=open\|done, dueFrom, dueTo, page, pageSize` | `Task[]` (assigned to me, across projects) |

### 4.8 Subtasks

| Method | Path | Auth | Req | Res |
|---|---|---|---|---|
| GET | `/tasks/:taskId/subtasks` | 🔒 member | – | `Subtask[]` |
| POST | `/tasks/:taskId/subtasks` | 🛡 `CONTRIBUTOR+` | `{ title, assigneeId? }` | `Subtask` |
| PATCH | `/subtasks/:subtaskId` | 🛡 `CONTRIBUTOR+` | `{ title?, isDone?, assigneeId?, order? }` | `Subtask` |
| DELETE | `/subtasks/:subtaskId` | 🛡 `CONTRIBUTOR+` | – | `{ success: true }` |

### 4.9 Task Comments

| Method | Path | Auth | Req | Res |
|---|---|---|---|---|
| GET | `/tasks/:taskId/comments` | 🔒 member | query `page, pageSize` | `Comment[]` |
| POST | `/tasks/:taskId/comments` | 🛡 `CONTRIBUTOR+` | `{ body, mentions?: string[], parentCommentId? }` | `Comment` |
| PATCH | `/comments/:commentId` | author only | `{ body }` | `Comment` |
| DELETE | `/comments/:commentId` | author or `MANAGER+` | – | `{ success: true }` |

### 4.10 Status Updates

| Method | Path | Auth | Req | Res |
|---|---|---|---|---|
| GET | `/projects/:projectId/status-updates` | 🔒 member | query `page, pageSize` | `StatusUpdate[]` newest first |
| POST | `/projects/:projectId/status-updates` | 🛡 `CONTRIBUTOR+` | `{ health, title, summary, accomplishments?, blockers?, nextSteps?, progress? }` (also updates `Project.health`) | `StatusUpdate` |
| GET | `/status-updates/:id` | 🔒 member | – | `StatusUpdate` |
| PATCH | `/status-updates/:id` | author or `MANAGER+` | same as create, all optional | `StatusUpdate` |
| DELETE | `/status-updates/:id` | author or `MANAGER+` | – | `{ success: true }` |
| POST | `/status-updates/:id/reactions` | 🔒 member | `{ emoji }` (toggle) | `StatusUpdate` |
| GET | `/status-updates/:id/comments` | 🔒 member | – | `StatusUpdateComment[]` |
| POST | `/status-updates/:id/comments` | 🔒 member | `{ body }` | `StatusUpdateComment` |
| DELETE | `/status-update-comments/:id` | author or `MANAGER+` | – | `{ success: true }` |

### 4.11 Messaging (channels, DMs)

| Method | Path | Auth | Req | Res |
|---|---|---|---|---|
| GET | `/channels` | 🔒 | query `type?` | `Channel[]` (mine, sorted by last activity) |
| POST | `/channels` | 🔒 | `{ type: "GROUP"\|"DIRECT", name?, memberIds: string[] }` (DIRECT returns existing if present) | `Channel` |
| GET | `/channels/:channelId` | 🔒 member | – | `Channel` |
| PATCH | `/channels/:channelId` | 🔒 member | `{ name?, isMuted? }` | `Channel` |
| POST | `/channels/:channelId/members` | 🔒 member | `{ userId }` | `Channel` |
| DELETE | `/channels/:channelId/members/:userId` | 🔒 member | – | `Channel` |
| GET | `/channels/:channelId/messages` | 🔒 member | query `before?: messageId, limit=30` (cursor) | `Message[]` oldest→newest |
| POST | `/channels/:channelId/messages` | 🔒 member | `{ body, attachmentIds?: string[], replyToMessageId?, mentions? }` | `Message` |
| PATCH | `/messages/:messageId` | sender | `{ body }` | `Message` |
| DELETE | `/messages/:messageId` | sender or `MANAGER+` | – | `{ success: true }` |
| POST | `/messages/:messageId/reactions` | 🔒 member | `{ emoji }` (toggle) | `Message` |
| POST | `/channels/:channelId/read` | 🔒 member | `{ lastReadMessageId }` | `{ unreadCount: 0 }` |
| POST | `/channels/:channelId/typing` | 🔒 member | – | `{ success: true }` |

> Project channels (`type=PROJECT`) are auto-created with the project. **Realtime** (WebSocket `/ws`) events: `message.created`, `message.updated`, `message.deleted`, `typing`, `notification.created`, `task.updated`, `task.moved`. Frontend simulates these with timers in mock mode.

### 4.12 Notifications

| Method | Path | Auth | Req | Res |
|---|---|---|---|---|
| GET | `/notifications` | 🔒 | query `isRead?, type?, page, pageSize` | `Notification[]` |
| GET | `/notifications/unread-count` | 🔒 | – | `{ count: number }` |
| PATCH | `/notifications/:id/read` | 🔒 | – | `Notification` |
| POST | `/notifications/read-all` | 🔒 | – | `{ updated: number }` |
| DELETE | `/notifications/:id` | 🔒 | – | `{ success: true }` |
| GET | `/notifications/preferences` | 🔒 | – | `{ [type in NotificationType]: { inApp: boolean, email: boolean } }` |
| PUT | `/notifications/preferences` | 🔒 | same shape | same shape |

### 4.13 Activity Log

| Method | Path | Auth | Req | Res |
|---|---|---|---|---|
| GET | `/projects/:projectId/activity` | 🔒 member | query `actorId?, entityType?, action?, from?, to?, page, pageSize` | `ActivityLog[]` |
| GET | `/tasks/:taskId/activity` | 🔒 member | query `page, pageSize` | `ActivityLog[]` |
| GET | `/activity` | 🔒 | query `page, pageSize` (my projects) | `ActivityLog[]` |

### 4.14 Time Tracking

| Method | Path | Auth | Req | Res |
|---|---|---|---|---|
| GET | `/tasks/:taskId/time-entries` | 🔒 member | – | `TimeEntry[]` |
| POST | `/tasks/:taskId/time-entries` | 🛡 `CONTRIBUTOR+` | `{ startedAt, endedAt?, durationMinutes?, description?, isBillable? }` | `TimeEntry` |
| POST | `/tasks/:taskId/timer/start` | 🛡 `CONTRIBUTOR+` | – | `TimeEntry` (stops any other running timer of the user) |
| POST | `/tasks/:taskId/timer/stop` | 🛡 `CONTRIBUTOR+` | – | `TimeEntry` |
| GET | `/me/timer` | 🔒 | – | `TimeEntry \| null` (running) |
| PATCH | `/time-entries/:id` | owner or `MANAGER+` | `{ startedAt?, endedAt?, durationMinutes?, description?, isBillable? }` | `TimeEntry` |
| DELETE | `/time-entries/:id` | owner or `MANAGER+` | – | `{ success: true }` |
| GET | `/time-entries` | 🔒 | query `projectId?, userId?, from, to, isBillable?, page, pageSize` | `TimeEntry[]` |

### 4.15 Files

| Method | Path | Auth | Req | Res |
|---|---|---|---|---|
| POST | `/files` | 🔒 | `multipart/form-data`: `file`, `projectId?`, `taskId?` | `FileItem` |
| GET | `/projects/:projectId/files` | 🔒 member | query `q, mimeType, page, pageSize` | `FileItem[]` |
| GET | `/tasks/:taskId/files` | 🔒 member | – | `FileItem[]` |
| GET | `/files/:fileId` | 🔒 member | – | `FileItem` |
| GET | `/files/:fileId/download` | 🔒 member | – | binary stream |
| PATCH | `/files/:fileId` | uploader or `MANAGER+` | `{ name }` | `FileItem` |
| POST | `/files/:fileId/versions` | 🛡 `CONTRIBUTOR+` | `multipart`: `file` | `FileItem` (version+1) |
| DELETE | `/files/:fileId` | uploader or `MANAGER+` | – | `{ success: true }` |

### 4.16 Reports & Dashboard

| Method | Path | Auth | Req | Res |
|---|---|---|---|---|
| GET | `/dashboard` | 🔒 | – | `DashboardSummary` |
| GET | `/reports/project/:projectId/summary` | 🔒 member | – | `{ totalTasks, completed, overdue, avgCycleTimeDays, tasksByStage: {stageId, name, count}[], tasksByPriority: {priority, count}[], tasksByAssignee: {user: UserSummary, open, done}[] }` |
| GET | `/reports/project/:projectId/burndown` | 🔒 member | query `from, to` | `{ date: string, remaining: number, ideal: number }[]` |
| GET | `/reports/project/:projectId/velocity` | 🔒 member | query `weeks=8` | `{ weekStart: string, completedTasks: number, completedPoints: number }[]` |
| GET | `/reports/workload` | 🛡 `MANAGER+` | query `projectId?, from, to` | `{ user: UserSummary, openTasks: number, estimateMinutes: number, loggedMinutes: number }[]` |
| GET | `/reports/time` | 🛡 `MANAGER+` | query `projectId?, userId?, from, to, groupBy=user\|project\|task\|day` | `{ key: string, label: string, totalMinutes: number, billableMinutes: number }[]` |
| GET | `/reports/export` | 🛡 `MANAGER+` | query `type, projectId?, from, to, format=csv\|xlsx` | binary |

### 4.17 Search

| Method | Path | Auth | Req | Res |
|---|---|---|---|---|
| GET | `/search` | 🔒 | query `q, types=project,task,user,file,message` | `{ projects: Project[], tasks: Task[], users: UserSummary[], files: FileItem[], messages: Message[] }` (max 5 each) |

---

## 5. Permission Matrix (default roles)

| Permission | ADMIN | MANAGER | MEMBER | GUEST |
|---|---|---|---|---|
| `user.create/update/delete`, `role.manage` | ✅ | ❌ | ❌ | ❌ |
| `role.read` | ✅ | ✅ | ❌ | ❌ |
| `project.create` | ✅ | ✅ | ✅ | ❌ |
| Access all projects | ✅ | ❌ (member only) | ❌ | ❌ |
| Reports (workload/time/export) | ✅ | ✅ | ❌ | ❌ |
| Send messages | ✅ | ✅ | ✅ | ❌ (read-only) |

Project-level: `OWNER` > `MANAGER` > `CONTRIBUTOR` > `VIEWER` (VIEWER is read-only).

## 6. Business Rules (backend must enforce)

1. A new project gets default stages: **To Do (TODO), In Progress (IN_PROGRESS), Review (REVIEW), Done (DONE)**, plus a `PROJECT` channel and the creator as `OWNER`.
2. `Task.key` = `{Project.key}-{sequence}`, unique and never reused.
3. Moving a task into a `DONE` category stage sets `completedAt`; moving out clears it.
4. Stage `wipLimit` is advisory (return a `warning` field in meta, do not block).
5. A stage with tasks cannot be deleted without `moveTasksTo`.
6. `Task.loggedMinutes` = sum of its `TimeEntry.durationMinutes`.
7. `Project.progress` = completed tasks / total tasks × 100.
8. Posting a status update updates `Project.health`.
9. Mentions (`@user`) create `COMMENT_MENTION` notifications; assignments create `TASK_ASSIGNED`.
10. A user can have only one running timer.
11. File limit 25 MB; allowed types: images, pdf, office docs, zip, txt, csv.
