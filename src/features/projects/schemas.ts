import { z } from 'zod';
import { PRIORITIES, PROJECT_STATUSES, type CreateProjectBody, type Project } from '@/types/api';

export const PROJECT_COLORS = [
  '#6366f1',
  '#0ea5e9',
  '#10b981',
  '#f59e0b',
  '#f43f5e',
  '#8b5cf6',
  '#14b8a6',
  '#64748b',
];

/** Form values are strings (inputs); `toProjectBody` converts them to the API shape. */
export const projectFormSchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required').max(80),
    key: z
      .string()
      .trim()
      .regex(/^[A-Za-z][A-Za-z0-9]{1,9}$/, '2–10 letters or digits, starting with a letter'),
    description: z.string().trim().max(5000),
    color: z.string(),
    status: z.enum(PROJECT_STATUSES),
    priority: z.enum(PRIORITIES),
    startDate: z.string(),
    dueDate: z.string(),
    budget: z
      .string()
      .trim()
      .refine(
        (v) => v === '' || (Number.isFinite(Number(v)) && Number(v) >= 0),
        'Enter a positive number',
      ),
    currency: z
      .string()
      .trim()
      .refine((v) => v === '' || /^[A-Za-z]{3}$/.test(v), 'Use a 3-letter code like USD'),
    memberIds: z.array(z.string()),
  })
  .refine((v) => !v.startDate || !v.dueDate || v.startDate <= v.dueDate, {
    path: ['dueDate'],
    message: 'Due date must be after the start date',
  });

export type ProjectForm = z.infer<typeof projectFormSchema>;

export const emptyProjectForm: ProjectForm = {
  name: '',
  key: '',
  description: '',
  color: PROJECT_COLORS[0]!,
  status: 'PLANNING',
  priority: 'MEDIUM',
  startDate: '',
  dueDate: '',
  budget: '',
  currency: 'USD',
  memberIds: [],
};

export const projectToForm = (p: Project): ProjectForm => ({
  name: p.name,
  key: p.key,
  description: p.description ?? '',
  color: p.color,
  status: p.status,
  priority: p.priority,
  startDate: p.startDate ?? '',
  dueDate: p.dueDate ?? '',
  budget: p.budget?.toString() ?? '',
  currency: p.currency ?? '',
  memberIds: [],
});

export function toProjectBody(v: ProjectForm): CreateProjectBody {
  return {
    name: v.name,
    key: v.key.toUpperCase(),
    description: v.description || null,
    color: v.color,
    status: v.status,
    priority: v.priority,
    startDate: v.startDate || null,
    dueDate: v.dueDate || null,
    budget: v.budget === '' ? null : Number(v.budget),
    currency: v.currency ? v.currency.toUpperCase() : null,
    memberIds: v.memberIds,
  };
}

/** Suggest a key from the name: "Customer Portal" → "CP", "Website" → "WEB". */
export function suggestKey(name: string) {
  const words = name
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, '')
    .split(/\s+/)
    .filter(Boolean);
  const key = words.length > 1 ? words.map((w) => w[0]).join('') : (words[0] ?? '').slice(0, 3);
  return /^[A-Z]/.test(key) ? key.slice(0, 10) : '';
}

export const PROJECT_SORTS = [
  ['updatedAt:desc', 'Recently updated'],
  ['name:asc', 'Name A–Z'],
  ['dueDate:asc', 'Due date'],
  ['progress:desc', 'Progress'],
  ['priority:desc', 'Priority'],
  ['createdAt:desc', 'Newest'],
] as const;
