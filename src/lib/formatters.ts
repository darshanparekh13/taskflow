import { format, formatDistanceToNowStrict, isValid, parseISO } from 'date-fns';

const toDate = (v: string | Date) => (typeof v === 'string' ? parseISO(v) : v);

export function formatDate(v: string | Date | null | undefined, pattern = 'MMM d, yyyy') {
  if (!v) return '—';
  const d = toDate(v);
  return isValid(d) ? format(d, pattern) : '—';
}

export function formatRelative(v: string | Date | null | undefined) {
  if (!v) return 'never';
  const d = toDate(v);
  return isValid(d) ? formatDistanceToNowStrict(d, { addSuffix: true }) : '—';
}

/** "ON_HOLD" → "On hold" for any spec enum value. */
export const enumLabel = (v: string) => v.charAt(0) + v.slice(1).toLowerCase().replace(/_/g, ' ');

export function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return (
    (parts[0]?.[0] ?? '') + (parts.length > 1 ? (parts.at(-1)?.[0] ?? '') : '')
  ).toUpperCase();
}

const AVATAR_HUES = [12, 32, 142, 172, 200, 222, 262, 292, 330];

/** Stable per-user hue for initials avatars. */
export function avatarHue(id: string) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return AVATAR_HUES[h % AVATAR_HUES.length]!;
}

export function formatMinutes(min: number | null | undefined) {
  if (!min) return '0m';
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h ? (m ? `${h}h ${m}m` : `${h}h`) : `${m}m`;
}
