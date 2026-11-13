import { z } from 'zod';
import { HEALTH_STATUSES, PRIORITIES, PROJECT_STATUSES } from '@/types/api';

export const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');
export const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a #rrggbb colour');

const fields = {
  name: z.string().trim().min(1, 'Name is required').max(80),
  description: z.string().trim().max(5000).nullable(),
  color: hexColor,
  icon: z.string().max(40).nullable(),
  status: z.enum(PROJECT_STATUSES),
  health: z.enum(HEALTH_STATUSES),
  priority: z.enum(PRIORITIES),
  startDate: dateOnly.nullable(),
  dueDate: dateOnly.nullable(),
  budget: z.number().nonnegative().nullable(),
  currency: z
    .string()
    .regex(/^[A-Z]{3}$/, 'Use a 3-letter currency code')
    .nullable(),
};

const datesInOrder = (v: { startDate?: string | null; dueDate?: string | null }) =>
  !v.startDate || !v.dueDate || v.startDate <= v.dueDate;
const datesIssue = { path: ['dueDate'], message: 'Due date must be after the start date' };

export const createProjectSchema = z
  .object({
    name: fields.name,
    key: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z][A-Z0-9]{1,9}$/, '2–10 letters/digits, starting with a letter'),
    description: fields.description.optional(),
    color: fields.color.optional(),
    icon: fields.icon.optional(),
    status: fields.status.optional(),
    priority: fields.priority.optional(),
    startDate: fields.startDate.optional(),
    dueDate: fields.dueDate.optional(),
    budget: fields.budget.optional(),
    currency: fields.currency.optional(),
    memberIds: z.array(z.string()).optional(),
    templateId: z.string().optional(),
  })
  .refine(datesInOrder, datesIssue);

export const updateProjectSchema = z
  .object({
    name: fields.name,
    description: fields.description,
    color: fields.color,
    icon: fields.icon,
    status: fields.status,
    health: fields.health,
    priority: fields.priority,
    startDate: fields.startDate,
    dueDate: fields.dueDate,
    budget: fields.budget,
    currency: fields.currency,
  })
  .partial()
  .refine(datesInOrder, datesIssue);
