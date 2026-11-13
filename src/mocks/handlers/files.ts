import { z } from 'zod';
import type { AnyPermission } from '@/lib/permissions';
import { checkFile } from '@/lib/files';
import { alive, logActivity, projectAccess } from '../access';
import { requireUser } from '../auth';
import { getBlob, putBlob } from '../blobs';
import { loadChannel } from '../chat-ops';
import { getDb, nowIso, type FileRecord, type UserRecord } from '../db';
import { created, fail, forbidden, notFound, ok, success } from '../http';
import { notify } from '../notify';
import { list } from '../paging';
import type { MockRouter } from '../router';
import { newId } from '../seed/rng';
import { toFile } from '../serialize';
import { loadTask } from '../task-ops';
import { parseBody } from '../validate';

/** multipart/form-data: the mock receives the browser FormData untouched. */
function readUpload(body: unknown): File {
  const file = body instanceof FormData ? body.get('file') : null;
  if (!(file instanceof Blob))
    return fail('VALIDATION_ERROR', 'Attach a file in the "file" field', [
      { field: 'file', message: 'Required' },
    ]);
  const problem = checkFile(file); // rule 11
  if (problem) fail('VALIDATION_ERROR', problem, [{ field: 'file', message: problem }]);
  return file as File;
}

const field = (body: unknown, name: string) => {
  const v = body instanceof FormData ? body.get(name) : null;
  return typeof v === 'string' && v ? v : null;
};

/**
 * Access follows what the file belongs to: its project (by permission), else the chat message's
 * channel, else only the uploader (e.g. an attachment not sent yet).
 */
function fileAccess(
  user: UserRecord,
  file: FileRecord,
  permission: AnyPermission = 'project.read',
) {
  const uploaderId = file.versions[0]!.uploadedById;
  if (file.projectId) {
    projectAccess(
      user,
      file.projectId,
      permission === 'file.manage' && uploaderId === user.id ? 'project.read' : permission,
    );
    return;
  }
  if (file.messageId) {
    const msg = getDb().messages.find((m) => m.id === file.messageId);
    const member = msg && loadChannel(msg.channelId).memberIds.includes(user.id);
    if (!member || (permission !== 'project.read' && uploaderId !== user.id)) forbidden();
    return;
  }
  if (uploaderId !== user.id) forbidden();
}

const loadFile = (id: string) =>
  getDb().files.find((f) => f.id === id && !f.deletedAt) ?? notFound('File');

export function registerFiles(router: MockRouter) {
  router.add('POST /files', async (ctx) => {
    const user = requireUser(ctx);
    const upload = readUpload(ctx.body);
    const taskId = field(ctx.body, 'taskId');
    const task = taskId ? loadTask(taskId) : null;
    const projectId = task?.projectId ?? field(ctx.body, 'projectId');
    if (projectId) projectAccess(user, projectId, 'file.upload');
    const id = newId();
    const now = nowIso();
    await putBlob(`${id}:1`, upload);
    const file: FileRecord = {
      id,
      projectId,
      taskId: task?.id ?? null,
      messageId: null,
      name: upload.name || 'upload',
      versions: [
        {
          version: 1,
          blobKey: `${id}:1`,
          mimeType: upload.type,
          sizeBytes: upload.size,
          uploadedById: user.id,
          createdAt: now,
        },
      ],
      createdAt: now,
      deletedAt: null,
    };
    getDb().files.push(file);
    if (projectId)
      logActivity({
        projectId,
        actor: user,
        action: 'UPLOADED',
        entityType: 'FILE',
        entityId: id,
        entityName: file.name,
        changes: task ? [{ field: 'task', from: null, to: task.key }] : null,
      });
    if (task)
      notify({
        userIds: task.assigneeIds,
        type: 'FILE_UPLOADED',
        title: `${user.name} attached ${file.name} to ${task.key}`,
        body: task.title,
        entityType: 'TASK',
        entityId: task.id,
        projectId: task.projectId,
        actor: user,
      });
    return created(toFile(getDb(), file));
  });

  router.add('GET /projects/:projectId/files', (ctx) => {
    const { project } = projectAccess(requireUser(ctx), ctx.params.projectId!);
    const mime = ctx.query.get('mimeType');
    // `mimeType` matches exactly, or as a prefix when it ends with "/" (e.g. "image/")
    const rows = alive(getDb().files).filter(
      (f) =>
        f.projectId === project.id &&
        (!mime ||
          (mime.endsWith('/')
            ? f.versions.at(-1)!.mimeType.startsWith(mime)
            : f.versions.at(-1)!.mimeType === mime)),
    );
    const { data, meta } = list(rows, ctx.query, {
      search: (f) => [f.name],
      sortBy: {
        createdAt: (f) => f.versions.at(-1)!.createdAt,
        name: (f) => f.name,
        sizeBytes: (f) => f.versions.at(-1)!.sizeBytes,
      },
      defaultSort: 'createdAt:desc',
    });
    return ok(
      data.map((f) => toFile(getDb(), f)),
      meta,
    );
  });

  router.add('GET /tasks/:taskId/files', (ctx) => {
    const task = loadTask(ctx.params.taskId!);
    projectAccess(requireUser(ctx), task.projectId);
    return ok(
      alive(getDb().files)
        .filter((f) => f.taskId === task.id)
        .map((f) => toFile(getDb(), f)),
    );
  });

  router.add('GET /files/:fileId', (ctx) => {
    const file = loadFile(ctx.params.fileId!);
    fileAccess(requireUser(ctx), file);
    return ok(toFile(getDb(), file));
  });

  router.add('GET /files/:fileId/download', async (ctx) => {
    const file = loadFile(ctx.params.fileId!);
    fileAccess(requireUser(ctx), file);
    const current = file.versions.at(-1)!;
    const blob = await getBlob(current.blobKey);
    if (!blob) return notFound('File content'); // e.g. browser storage was cleared
    return { status: 200, body: null, blob: new Blob([blob], { type: current.mimeType }) };
  });

  router.add('PATCH /files/:fileId', (ctx) => {
    const user = requireUser(ctx);
    const file = loadFile(ctx.params.fileId!);
    fileAccess(user, file, 'file.manage');
    const { name } = parseBody(
      z.object({ name: z.string().trim().min(1, 'Name is required').max(200) }),
      ctx.body,
    );
    const from = file.name;
    file.name = name;
    if (file.projectId)
      logActivity({
        projectId: file.projectId,
        actor: user,
        action: 'UPDATED',
        entityType: 'FILE',
        entityId: file.id,
        entityName: name,
        changes: [{ field: 'name', from, to: name }],
      });
    return ok(toFile(getDb(), file));
  });

  router.add('POST /files/:fileId/versions', async (ctx) => {
    const user = requireUser(ctx);
    const file = loadFile(ctx.params.fileId!);
    fileAccess(user, file, 'file.upload');
    const upload = readUpload(ctx.body);
    const version = file.versions.at(-1)!.version + 1;
    await putBlob(`${file.id}:${version}`, upload);
    file.versions.push({
      version,
      blobKey: `${file.id}:${version}`,
      mimeType: upload.type,
      sizeBytes: upload.size,
      uploadedById: user.id,
      createdAt: nowIso(),
    });
    if (file.projectId)
      logActivity({
        projectId: file.projectId,
        actor: user,
        action: 'UPLOADED',
        entityType: 'FILE',
        entityId: file.id,
        entityName: file.name,
        changes: [{ field: 'version', from: version - 1, to: version }],
      });
    return created(toFile(getDb(), file));
  });

  router.add('DELETE /files/:fileId', (ctx) => {
    const user = requireUser(ctx);
    const file = loadFile(ctx.params.fileId!);
    fileAccess(user, file, 'file.manage');
    file.deletedAt = nowIso();
    if (file.projectId)
      logActivity({
        projectId: file.projectId,
        actor: user,
        action: 'DELETED',
        entityType: 'FILE',
        entityId: file.id,
        entityName: file.name,
      });
    return success();
  });
}
