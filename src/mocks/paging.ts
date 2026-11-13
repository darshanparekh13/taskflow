import type { PageMeta } from '@/types/api';

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

type Sortable = string | number | boolean | null | undefined;

export interface ListOptions<T> {
  /** Fields matched by `q` (case-insensitive substring). */
  search?: (item: T) => (string | null | undefined)[];
  /** Sort key accessors by field name; `sort=field:asc|desc`. */
  sortBy?: Record<string, (item: T) => Sortable>;
  defaultSort?: string;
}

const compare = (a: Sortable, b: Sortable) => {
  if (a == null) return b == null ? 0 : 1;
  if (b == null) return -1;
  return typeof a === 'string' && typeof b === 'string'
    ? a.localeCompare(b)
    : Number(a) - Number(b);
};

/** Applies `q`, `sort`, `page`, `pageSize` (§1 pagination rules) to an already-filtered list. */
export function list<T>(items: T[], query: URLSearchParams, opts: ListOptions<T> = {}) {
  const q = query.get('q')?.trim().toLowerCase();
  let rows =
    q && opts.search
      ? items.filter((i) => opts.search!(i).some((v) => v?.toLowerCase().includes(q)))
      : [...items];

  const [field, dir] = (query.get('sort') ?? opts.defaultSort ?? '').split(':');
  const key = field ? opts.sortBy?.[field] : undefined;
  if (key) {
    const sign = dir === 'desc' ? -1 : 1;
    rows = rows.sort((a, b) => sign * compare(key(a), key(b)));
  }

  const pageSize = Math.min(
    MAX_PAGE_SIZE,
    Math.max(1, Number(query.get('pageSize')) || DEFAULT_PAGE_SIZE),
  );
  const total = rows.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.max(1, Number(query.get('page')) || 1);
  const meta: PageMeta = { page, pageSize, total, totalPages };
  return { data: rows.slice((page - 1) * pageSize, page * pageSize), meta };
}

export const boolParam = (query: URLSearchParams, name: string) => {
  const v = query.get(name);
  return v === 'true' ? true : v === 'false' ? false : undefined;
};
