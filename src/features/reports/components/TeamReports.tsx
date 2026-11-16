import { Download } from 'lucide-react';
import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, Tooltip, XAxis, YAxis } from 'recharts';
import { FilterSelect } from '@/components/FilterSelect';
import { Button } from '@/components/ui/button';
import { useProjects } from '@/features/projects/hooks';
import { formatMinutes } from '@/lib/formatters';
import { TIME_GROUP_BY, type ExportQuery, type TimeGroupBy } from '@/types/api';
import { exportCsv, useTimeReport, useWorkload } from '../hooks';
import type { ReportTabProps } from '../types';
import { axis, grid, token, tooltip } from '../chartTheme';
import { ChartCard } from './charts';

const hours = (m: number) => Math.round((m / 60) * 10) / 10;

function ExportButton({ query }: { query: ExportQuery }) {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={busy}
      onClick={() => {
        setBusy(true);
        void exportCsv(query).finally(() => setBusy(false));
      }}
    >
      <Download /> CSV
    </Button>
  );
}

function Rows({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <div className="mt-4 max-h-80 overflow-auto">
      <table className="w-full min-w-[420px] text-sm">
        <thead className="sticky top-0 bg-card">
          <tr className="border-b text-xs uppercase tracking-wide text-muted-foreground">
            {head.map((h, i) => (
              <th
                key={h}
                className={i ? 'py-2 text-right font-medium' : 'py-2 text-left font-medium'}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map(([first, ...rest], i) => (
            <tr key={i}>
              <th scope="row" className="max-w-72 truncate py-2 text-left font-normal">
                {first}
              </th>
              {rest.map((c, j) => (
                <td key={j} className="py-2 text-right tabular-nums">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** MANAGER+ only (`report.view`): workload per person and time grouped by user/project/task/day. */
export function TeamReports({ state, from, to }: ReportTabProps) {
  const { params, set } = state;
  const projects = useProjects({ pageSize: 100, sort: 'name:asc' });
  const groupBy: TimeGroupBy = TIME_GROUP_BY.includes(params.groupBy as TimeGroupBy)
    ? (params.groupBy as TimeGroupBy)
    : 'user';
  const scope = { projectId: params.projectId, from, to };
  const workload = useWorkload(scope);
  const time = useTimeReport({ ...scope, groupBy });
  const sum = (time.data ?? []).reduce((n, r) => n + r.totalMinutes, 0);
  const billable = (time.data ?? []).reduce((n, r) => n + r.billableMinutes, 0);

  return (
    <div className="space-y-6">
      <FilterSelect
        label="Projects"
        value={params.projectId}
        options={(projects.data?.data ?? []).map((p) => [p.id, p.name])}
        onChange={(v) => set({ projectId: v })}
      />

      <ChartCard
        title="Workload"
        label="Open tasks, estimated hours and logged hours per person"
        isLoading={workload.isLoading}
        error={workload.error}
        onRetry={() => void workload.refetch()}
        isEmpty={!workload.data?.length}
        actions={<ExportButton query={{ type: 'workload', ...scope }} />}
        footer={
          <Rows
            head={['Person', 'Open tasks', 'Estimate', 'Logged']}
            rows={(workload.data ?? []).map((r) => [
              r.user.name,
              r.openTasks,
              formatMinutes(r.estimateMinutes),
              formatMinutes(r.loggedMinutes),
            ])}
          />
        }
      >
        <BarChart
          data={(workload.data ?? []).map((r) => ({
            name: r.user.name.split(' ')[0],
            estimate: hours(r.estimateMinutes),
            logged: hours(r.loggedMinutes),
          }))}
        >
          <CartesianGrid {...grid} />
          <XAxis dataKey="name" {...axis} />
          <YAxis width={40} unit="h" {...axis} />
          <Tooltip {...tooltip} formatter={(v: number) => `${v}h`} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Bar
            dataKey="estimate"
            name="Open estimate"
            fill={token('chart-1')}
            radius={[4, 4, 0, 0]}
          />
          <Bar
            dataKey="logged"
            name="Logged in range"
            fill={token('chart-2')}
            radius={[4, 4, 0, 0]}
          />
        </BarChart>
      </ChartCard>

      <ChartCard
        title="Time"
        label={`Total and billable hours grouped by ${groupBy}`}
        actions={
          <div className="flex items-center gap-2">
            <FilterSelect
              label="Group by"
              value={groupBy}
              options={TIME_GROUP_BY.map((g) => [g, `By ${g}`])}
              onChange={(v) => set({ groupBy: v === 'user' ? undefined : v })}
            />
            <ExportButton query={{ type: 'time', ...scope, groupBy } as ExportQuery} />
          </div>
        }
        isLoading={time.isLoading}
        error={time.error}
        onRetry={() => void time.refetch()}
        isEmpty={!time.data?.length}
        footer={
          <Rows
            head={[groupBy, `Total ${formatMinutes(sum)}`, `Billable ${formatMinutes(billable)}`]}
            rows={(time.data ?? []).map((r) => [
              r.label,
              formatMinutes(r.totalMinutes),
              formatMinutes(r.billableMinutes),
            ])}
          />
        }
      >
        <BarChart
          data={(time.data ?? []).slice(0, groupBy === 'day' ? 92 : 15).map((r) => ({
            name: r.label,
            total: hours(r.totalMinutes),
            billable: hours(r.billableMinutes),
          }))}
        >
          <CartesianGrid {...grid} />
          <XAxis dataKey="name" minTickGap={16} {...axis} />
          <YAxis width={40} unit="h" {...axis} />
          <Tooltip {...tooltip} formatter={(v: number) => `${v}h`} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="total" name="Total" fill={token('chart-2')} radius={[4, 4, 0, 0]} />
          <Bar dataKey="billable" name="Billable" fill={token('chart-4')} radius={[4, 4, 0, 0]} />
        </BarChart>
      </ChartCard>
    </div>
  );
}
