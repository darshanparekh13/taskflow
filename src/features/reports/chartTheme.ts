/** Recharts reads plain props, so theme tokens are passed as hsl(var(--x)) strings. */
export const token = (name: string) => `hsl(var(--${name}))`;
export const axis = {
  stroke: token('muted-foreground'),
  fontSize: 12,
  tickLine: false,
  axisLine: false,
} as const;
export const grid = { stroke: token('border'), strokeDasharray: '3 3', vertical: false } as const;
export const tooltip = {
  contentStyle: {
    background: token('popover'),
    border: `1px solid ${token('border')}`,
    borderRadius: 8,
    color: token('popover-foreground'),
    fontSize: 12,
  },
  cursor: { fill: token('muted'), opacity: 0.5 },
} as const;

export const CATEGORY_COLORS = {
  TODO: token('chart-1'),
  IN_PROGRESS: token('chart-2'),
  REVIEW: token('chart-3'),
  DONE: token('chart-4'),
} as const;
