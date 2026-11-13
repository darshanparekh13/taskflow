import { dueGroup, extractMentions, groupByDue, isOverdue } from './utils';

const now = new Date(2026, 10, 13, 9, 0); // Fri 13 Nov 2026, local time

describe('task utils', () => {
  it('detects overdue only for open tasks', () => {
    expect(isOverdue({ dueDate: '2026-11-12', completedAt: null }, now)).toBe(true);
    expect(isOverdue({ dueDate: '2026-11-12', completedAt: '2026-11-12T10:00:00Z' }, now)).toBe(
      false,
    );
    expect(isOverdue({ dueDate: '2026-11-13', completedAt: null }, now)).toBe(false);
    expect(isOverdue({ dueDate: null, completedAt: null }, now)).toBe(false);
  });

  it('groups by due date', () => {
    const t = (dueDate: string | null) => ({ dueDate, completedAt: null });
    expect(dueGroup(t('2026-11-01'), now)).toBe('Overdue');
    expect(dueGroup(t('2026-11-13'), now)).toBe('Today');
    expect(dueGroup(t('2026-11-20'), now)).toBe('This week');
    expect(dueGroup(t('2026-11-21'), now)).toBe('Later');
    expect(dueGroup(t(null), now)).toBe('No due date');
    const groups = groupByDue([t('2026-11-01'), t(null), t('2026-11-01')], now);
    expect(groups.get('Overdue')).toHaveLength(2);
    expect([...groups.keys()]).toEqual(['Overdue', 'Today', 'This week', 'Later', 'No due date']);
  });

  it('extracts mentions still present in the text', () => {
    const people = [
      { id: '1', name: 'Ana Diaz' },
      { id: '2', name: 'Bo Li' },
    ];
    expect(extractMentions('Hi @Ana Diaz and Bo Li', people)).toEqual(['1']);
  });
});
