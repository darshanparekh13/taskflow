import type { RealtimeEvent } from '@/types/api';
import { alive, logActivity, visibleProjects } from './access';
import { userFromToken } from './auth';
import { channelsOf, createMessage, emitTyping } from './chat-ops';
import { getMockConfig } from './config';
import { getDb, saveDb, type UserRecord } from './db';
import { notify } from './notify';
import { addSocket } from './realtime';
import { emitTask, placeTask, taskName } from './task-ops';

const LINES = [
  'Quick heads-up: I just pushed an update 🚀',
  'Anyone free for a 5 min review?',
  'Thanks for the help earlier!',
  'Looks good to me 👍',
  'I added notes to the ticket.',
  'Can we sync after lunch?',
  'That bug is fixed on staging now.',
  'Sharing the new mockups in a bit.',
];
/** Client hint (mock only): which channel the user has open. */
let focusedChannel: string | null = null;
export const setFocusedChannel = (id: string | null) => {
  focusedChannel = id;
};

const pick = <T>(items: T[]): T => items[Math.floor(Math.random() * items.length)]!;

/** "Other users" doing things, so chat and notifications feel live in mock mode. */
function step(me: UserRecord) {
  const db = getDb();
  const people = (ids: string[]) =>
    ids
      .map((id) => db.users.find((u) => u.id === id))
      .filter(
        (u): u is UserRecord =>
          !!u && u.isActive && !u.deletedAt && u.id !== me.id && u.role !== 'GUEST',
      );
  const roll = Math.random();

  if (roll < 0.7) {
    const mine = channelsOf(me.id);
    // favour the conversation the user is looking at, so the demo feels live
    const channel =
      (focusedChannel && Math.random() < 0.4 && mine.find((c) => c.id === focusedChannel)) ||
      pick(mine);
    const others = channel ? people(channel.memberIds) : [];
    if (!channel || !others.length) return;
    const sender = pick(others);
    emitTyping(sender, channel);
    setTimeout(
      () => {
        createMessage(sender, channel, { body: pick(LINES) });
        saveDb();
      },
      1500 + Math.random() * 1500,
    );
    return;
  }

  const projectIds = new Set(visibleProjects(me).map((p) => p.id));
  const tasks = alive(db.tasks).filter((t) => projectIds.has(t.projectId) && !t.completedAt);
  const task = tasks.length ? pick(tasks) : null;
  const actor =
    task &&
    pick(
      people(
        alive(db.members)
          .filter((m) => m.projectId === task.projectId && m.role !== 'VIEWER')
          .map((m) => m.userId),
      ),
    );
  if (!task || !actor) return;

  if (roll < 0.85) {
    notify({
      userIds: [me.id],
      type: 'TASK_UPDATED',
      title: `${actor.name} updated ${task.key}`,
      body: task.title,
      entityType: 'TASK',
      entityId: task.id,
      projectId: task.projectId,
      actor,
    });
  } else {
    const stages = alive(db.stages)
      .filter((s) => s.projectId === task.projectId)
      .sort((a, b) => a.order - b.order);
    const from = stages.findIndex((s) => s.id === task.stageId);
    const to = stages[from + 1];
    if (!to || to.category === 'DONE') return; // keep demo boards from emptying out
    placeTask(task, to);
    logActivity({
      projectId: task.projectId,
      actor,
      action: 'MOVED',
      entityType: 'TASK',
      entityId: task.id,
      entityName: taskName(task),
      changes: [{ field: 'stage', from: stages[from]!.name, to: to.name }],
    });
    emitTask(task, 'task.moved', actor.id);
  }
  saveDb();
}

function startSimulator(me: UserRecord) {
  let timer: ReturnType<typeof setTimeout>;
  let stopped = false;
  const tick = () => {
    if (stopped) return;
    try {
      step(me);
    } catch (e) {
      console.warn('[mock realtime] simulation step failed', e);
    }
    timer = setTimeout(tick, 5000 + Math.random() * 7000);
  };
  timer = setTimeout(tick, 3000);
  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}

/** WebSocket handshake equivalent: validates the token, then streams this user's events. */
export function connect(token: string, listener: (e: RealtimeEvent) => void): () => void {
  const user = userFromToken(token);
  const off = addSocket(user.id, listener);
  const stopSim = getMockConfig().simulateRealtime ? startSimulator(user) : () => undefined;
  return () => {
    off();
    stopSim();
  };
}
