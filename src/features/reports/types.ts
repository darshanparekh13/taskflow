import type { useListParams } from '@/lib/url-state';

export const REPORT_KEYS = ['tab', 'projectId', 'from', 'to', 'groupBy'] as const;
export type ReportState = ReturnType<typeof useListParams<(typeof REPORT_KEYS)[number]>>;

export interface ReportTabProps {
  state: ReportState;
  from: string;
  to: string;
}
