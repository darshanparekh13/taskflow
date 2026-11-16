import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/apiClient';
import { saveBlob } from '@/lib/files';
import type {
  BurndownPoint,
  DashboardSummary,
  DateRangeQuery,
  ExportQuery,
  ProjectSummaryReport,
  TimeReportQuery,
  TimeReportRow,
  VelocityPoint,
  WorkloadQuery,
  WorkloadRow,
} from '@/types/api';

export const reportsApi = {
  dashboard: () => api.get<DashboardSummary>('/dashboard'),
  summary: (projectId: string) =>
    api.get<ProjectSummaryReport>(`/reports/project/${projectId}/summary`),
  burndown: (projectId: string, query: DateRangeQuery) =>
    api.get<BurndownPoint[]>(`/reports/project/${projectId}/burndown`, query),
  velocity: (projectId: string, weeks: number) =>
    api.get<VelocityPoint[]>(`/reports/project/${projectId}/velocity`, { weeks }),
  workload: (query: WorkloadQuery) => api.get<WorkloadRow[]>('/reports/workload', query),
  time: (query: TimeReportQuery) => api.get<TimeReportRow[]>('/reports/time', query),
  export: (query: ExportQuery) => api.blob('/reports/export', { format: 'csv', ...query }),
};

const all = ['reports'] as const;
const opts = { placeholderData: keepPreviousData, staleTime: 30_000 };

export const useDashboard = () =>
  useQuery({ queryKey: ['dashboard'], queryFn: reportsApi.dashboard, staleTime: 30_000 });

export const useProjectSummary = (projectId?: string) =>
  useQuery({
    queryKey: [...all, 'summary', projectId],
    queryFn: () => reportsApi.summary(projectId!),
    enabled: !!projectId,
    ...opts,
  });

export const useBurndown = (projectId: string | undefined, query: DateRangeQuery) =>
  useQuery({
    queryKey: [...all, 'burndown', projectId, query],
    queryFn: () => reportsApi.burndown(projectId!, query),
    enabled: !!projectId,
    ...opts,
  });

export const useVelocity = (projectId?: string, weeks = 8) =>
  useQuery({
    queryKey: [...all, 'velocity', projectId, weeks],
    queryFn: () => reportsApi.velocity(projectId!, weeks),
    enabled: !!projectId,
    ...opts,
  });

export const useWorkload = (query: WorkloadQuery, enabled = true) =>
  useQuery({
    queryKey: [...all, 'workload', query],
    queryFn: () => reportsApi.workload(query),
    enabled,
    ...opts,
  });

export const useTimeReport = (query: TimeReportQuery, enabled = true) =>
  useQuery({
    queryKey: [...all, 'time', query],
    queryFn: () => reportsApi.time(query),
    enabled,
    ...opts,
  });

export async function exportCsv(query: ExportQuery) {
  saveBlob(await reportsApi.export(query), `taskflow-${query.type}-${query.from ?? 'all'}.csv`);
}
