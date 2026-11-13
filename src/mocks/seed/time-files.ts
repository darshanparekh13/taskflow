import type { Db, FileRecord, TimeEntryRecord } from '../db';
import type { Rng } from './rng';

const DAY = 86_400_000;
const NOTES = [
  'Implementation',
  'Code review',
  'Pairing session',
  'Bug fixing',
  'Research',
  'Meetings and planning',
  'Testing',
  null,
  null,
];

const FILES: [name: string, mime: string, kb: [number, number]][] = [
  ['Homepage mockup.svg', 'image/svg+xml', [180, 900]],
  ['Wireframes v2.svg', 'image/svg+xml', [120, 600]],
  ['Requirements.pdf', 'application/pdf', [200, 1800]],
  ['Kickoff notes.txt', 'text/plain', [2, 12]],
  ['Metrics export.csv', 'text/csv', [8, 90]],
  ['Budget.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', [30, 240]],
  [
    'Brief.docx',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    [40, 300],
  ],
  ['Assets.zip', 'application/zip', [2000, 18000]],
  ['Architecture diagram.svg', 'image/svg+xml', [90, 400]],
  ['Release checklist.pdf', 'application/pdf', [60, 400]],
];

type Out = Pick<Db, 'timeEntries' | 'files'>;

/** ~3 months of weekday time entries on assigned tasks, plus project/task/chat files. */
export function seedTimeAndFiles(
  rng: Rng,
  now: Date,
  db: Pick<Db, 'users' | 'projects' | 'tasks' | 'members' | 'messages' | 'channels'>,
): Out {
  const out: Out = { timeEntries: [], files: [] };
  const internal = new Set(db.projects.filter((p) => p.key === 'INT').map((p) => p.id));
  const started = new Set(db.projects.filter((p) => p.status !== 'PLANNING').map((p) => p.id));
  const today = new Date(now);
  today.setUTCHours(0, 0, 0, 0);

  for (const user of db.users.filter((u) => u.isActive && u.role !== 'GUEST')) {
    const mine = db.tasks.filter(
      (t) => t.assigneeIds.includes(user.id) && started.has(t.projectId),
    );
    if (!mine.length) continue;
    for (let d = 90; d >= 1; d--) {
      const day = new Date(today.getTime() - d * DAY);
      if (day.getUTCDay() === 0 || day.getUTCDay() === 6) continue;
      const open = mine.filter(
        (t) =>
          Date.parse(t.createdAt) < day.getTime() &&
          (!t.completedAt || Date.parse(t.completedAt) > day.getTime()),
      );
      if (!open.length) continue;
      const n = rng.chance(0.15) ? 0 : rng.chance(0.3) ? 2 : 1;
      let hour = rng.int(8, 10);
      for (let i = 0; i < n; i++) {
        const task = rng.pick(open);
        const minutes = rng.int(2, 16) * 15;
        const startedAt = new Date(day.getTime() + hour * 3_600_000 + rng.int(0, 3) * 15 * 60_000);
        const endedAt = new Date(startedAt.getTime() + minutes * 60_000);
        hour += Math.ceil(minutes / 60) + 1;
        out.timeEntries.push({
          id: rng.uuid(),
          taskId: task.id,
          projectId: task.projectId,
          userId: user.id,
          startedAt: startedAt.toISOString(),
          endedAt: endedAt.toISOString(),
          durationMinutes: minutes,
          description: rng.pick(NOTES),
          isBillable: !internal.has(task.projectId) && rng.chance(0.8),
          createdAt: endedAt.toISOString(),
          deletedAt: null,
        } satisfies TimeEntryRecord);
      }
    }
  }

  const file = (
    name: string,
    mime: string,
    kb: [number, number],
    uploaderId: string,
    at: number,
    extra: Partial<FileRecord>,
  ): FileRecord => {
    const versions = Array.from({ length: rng.chance(0.25) ? 2 : 1 }, (_, i) => ({
      version: i + 1,
      blobKey: `seed:${mime}|${name}`,
      mimeType: mime,
      sizeBytes: rng.int(kb[0], kb[1]) * 1024,
      uploadedById: uploaderId,
      createdAt: new Date(at + i * 3 * DAY).toISOString(),
    }));
    return {
      id: rng.uuid(),
      projectId: null,
      taskId: null,
      messageId: null,
      name,
      versions,
      createdAt: versions[0]!.createdAt,
      deletedAt: null,
      ...extra,
    };
  };

  for (const p of db.projects) {
    const workers = db.members
      .filter((m) => m.projectId === p.id && m.role !== 'VIEWER')
      .map((m) => m.userId);
    const tasks = db.tasks.filter((t) => t.projectId === p.id);
    for (const [name, mime, kb] of rng.sample(FILES, rng.int(4, 8))) {
      const at = Date.parse(p.createdAt) + rng.int(1, 30) * DAY;
      const onTask = rng.chance(0.4) ? rng.pick(tasks) : null;
      out.files.push(
        file(name, mime, kb, rng.pick(workers), Math.min(at, now.getTime() - 4 * DAY), {
          projectId: p.id,
          taskId: onTask?.id ?? null,
        }),
      );
    }
  }

  // a few chat attachments in project channels
  const projectChannels = db.channels.filter((c) => c.type === 'PROJECT');
  for (const msg of rng.sample(
    db.messages.filter((m) => !m.deletedAt && projectChannels.some((c) => c.id === m.channelId)),
    6,
  )) {
    const [name, mime, kb] = rng.pick(
      FILES.filter(([, m]) => m.startsWith('image/') || m === 'application/pdf'),
    );
    const channel = projectChannels.find((c) => c.id === msg.channelId)!;
    const f = file(name, mime, kb, msg.senderId, Date.parse(msg.createdAt), {
      projectId: channel.projectId,
      messageId: msg.id,
    });
    f.versions = f.versions.slice(0, 1);
    out.files.push(f);
    msg.attachmentIds = [f.id];
  }
  return out;
}
