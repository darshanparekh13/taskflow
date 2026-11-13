import { addDays, format, parseISO, startOfDay } from 'date-fns';
import type { Priority, Task, TaskFilters as Filters } from '@/types/api';

export const todayIso = (now = new Date()) => format(now, 'yyyy-MM-dd');

export const isOverdue = (t: Pick<Task, 'dueDate' | 'completedAt'>, now = new Date()) =>
  !!t.dueDate && !t.completedAt && t.dueDate < todayIso(now);

export type DueGroup = 'Overdue' | 'Today' | 'This week' | 'Later' | 'No due date';
export const DUE_GROUPS: DueGroup[] = ['Overdue', 'Today', 'This week', 'Later', 'No due date'];

/** My Tasks grouping by due date (dates are YYYY-MM-DD, compared as strings). */
export function dueGroup(t: Pick<Task, 'dueDate' | 'completedAt'>, now = new Date()): DueGroup {
  if (!t.dueDate) return 'No due date';
  const today = todayIso(now);
  if (t.dueDate < today && !t.completedAt) return 'Overdue';
  if (t.dueDate === today) return 'Today';
  if (t.dueDate <= format(addDays(startOfDay(now), 7), 'yyyy-MM-dd')) return 'This week';
  return 'Later';
}

export function groupByDue<T extends Pick<Task, 'dueDate' | 'completedAt'>>(
  tasks: T[],
  now = new Date(),
) {
  const groups = new Map<DueGroup, T[]>(DUE_GROUPS.map((g) => [g, []]));
  for (const t of tasks) groups.get(dueGroup(t, now))!.push(t);
  return groups;
}

/** "@Ana Diaz please look" → ids of members whose @Name is still in the text. */
export function extractMentions(body: string, people: { id: string; name: string }[]) {
  return people.filter((p) => body.includes(`@${p.name}`)).map((p) => p.id);
}

export const shortDate = (iso: string) => format(parseISO(iso), 'MMM d');

export const TASK_FILTER_KEYS = ['assigneeId', 'labelId', 'priority', 'overdue'] as const;
export type TaskFilterValues = Partial<Record<(typeof TASK_FILTER_KEYS)[number] | 'q', string>>;

/** URL strings → API filter object. */
export const toTaskFilters = (v: TaskFilterValues): Filters => ({
  q: v.q,
  assigneeId: v.assigneeId,
  labelId: v.labelId,
  priority: v.priority as Priority | undefined,
  overdue: v.overdue === 'true' || undefined,
});
