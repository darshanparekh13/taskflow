import { z } from 'zod';
import { PRIORITIES, TASK_TYPES, type CreateTaskBody } from '@/types/api';

const optionalNumber = (msg: string) =>
  z
    .string()
    .trim()
    .refine((v) => v === '' || (Number.isFinite(Number(v)) && Number(v) >= 0), msg);

export const taskFormSchema = z
  .object({
    title: z.string().trim().min(1, 'Title is required').max(200),
    stageId: z.string().min(1, 'Pick a stage'),
    type: z.enum(TASK_TYPES),
    priority: z.enum(PRIORITIES),
    assigneeIds: z.array(z.string()),
    labelIds: z.array(z.string()),
    startDate: z.string(),
    dueDate: z.string(),
    estimateHours: optionalNumber('Enter hours, e.g. 1.5'),
    storyPoints: z
      .string()
      .trim()
      .refine((v) => v === '' || /^\d+$/.test(v), 'Whole number'),
    description: z.string().max(20000),
  })
  .refine((v) => !v.startDate || !v.dueDate || v.startDate <= v.dueDate, {
    path: ['dueDate'],
    message: 'Due date must be on or after the start date',
  });

export type TaskForm = z.infer<typeof taskFormSchema>;

export const emptyTaskForm = (stageId: string): TaskForm => ({
  title: '',
  stageId,
  type: 'TASK',
  priority: 'MEDIUM',
  assigneeIds: [],
  labelIds: [],
  startDate: '',
  dueDate: '',
  estimateHours: '',
  storyPoints: '',
  description: '',
});

export const toTaskBody = (v: TaskForm): CreateTaskBody => ({
  title: v.title,
  stageId: v.stageId,
  type: v.type,
  priority: v.priority,
  assigneeIds: v.assigneeIds,
  labelIds: v.labelIds,
  startDate: v.startDate || null,
  dueDate: v.dueDate || null,
  estimateMinutes: v.estimateHours === '' ? null : Math.round(Number(v.estimateHours) * 60),
  storyPoints: v.storyPoints === '' ? null : Number(v.storyPoints),
  description: v.description.trim() || null,
});
