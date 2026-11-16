import { format, parseISO } from 'date-fns';
import { AlertTriangle, BarChart3, CheckCircle2, Download, ListTodo, Timer } from 'lucide-react';
import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ErrorState } from '@/components/ErrorState';
import { EmptyState } from '@/components/PageHeader';
import { UserAvatar } from '@/components/UserAvatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/misc';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useProjects } from '@/features/projects/hooks';
import { enumLabel } from '@/lib/formatters';
import { exportCsv, useBurndown, useProjectSummary, useVelocity } from '../hooks';
import type { ReportTabProps } from '../types';
import { axis, grid, token, tooltip } from '../chartTheme';
import { ChartCard, Kpi } from './charts';

const short = (d: string) => format(parseISO(d), 'MMM d');

export function ProjectReports({
  state,
  from,
  to,
  canExport,
}: ReportTabProps & { canExport: boolean }) {
  const { params, set } = state;
  const projects = useProjects({ pageSize: 100, sort: 'name:asc' });
  const list = (projects.data?.data ?? []).filter((p) => p.status !== 'ARCHIVED');
  const projectId = params.projectId ?? list[0]?.id;
  const summary = useProjectSummary(projectId);
  const burndown = useBurndown(projectId, { from, to });
  const velocity = useVelocity(projectId, 8);
  const [exporting, setExporting] = useState(false);
  const s = summary.data;

  if (projects.error)
    return (
      <ErrorState message="Could not load projects." onRetry={() => void projects.refetch()} />
    );
  if (projects.isLoading) return <Skeleton className="h-96" />;
  if (!list.length)
    return (
      <EmptyState
        icon={BarChart3}
        title="No projects to report on"
        description="Reports appear once you are a member of a project."
      />
    );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <Select value={projectId} onValueChange={(v) => set({ projectId: v })}>
          <SelectTrigger className="w-full sm:w-64" aria-label="Project">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {list.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {canExport && projectId && (
          <Button
            variant="outline"
            disabled={exporting}
            onClick={() => {
              setExporting(true);
              void exportCsv({ type: 'tasks', projectId, from, to }).finally(() =>
                setExporting(false),
              );
            }}
          >
            <Download /> Export tasks CSV
          </Button>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {summary.isLoading || !s ? (
          Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-24" />)
        ) : (
          <>
            <Kpi label="Total tasks" value={s.totalTasks} icon={ListTodo} />
            <Kpi
              label="Completed"
              value={s.completed}
              hint={s.totalTasks ? `${Math.round((s.completed / s.totalTasks) * 100)}%` : '–'}
              icon={CheckCircle2}
            />
            <Kpi
              label="Overdue"
              value={s.overdue}
              icon={AlertTriangle}
              tone={s.overdue ? 'danger' : undefined}
            />
            <Kpi label="Avg cycle time" value={`${s.avgCycleTimeDays} d`} icon={Timer} />
          </>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard
          title="Burndown"
          label={`Open tasks from ${from} to ${to}, against the ideal line`}
          isLoading={burndown.isLoading}
          error={burndown.error}
          onRetry={() => void burndown.refetch()}
          isEmpty={!burndown.data?.length}
        >
          <LineChart data={burndown.data}>
            <CartesianGrid {...grid} />
            <XAxis dataKey="date" tickFormatter={short} minTickGap={24} {...axis} />
            <YAxis allowDecimals={false} width={32} {...axis} />
            <Tooltip {...tooltip} labelFormatter={(d: string) => short(d)} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Line
              dataKey="remaining"
              name="Remaining"
              stroke={token('primary')}
              strokeWidth={2}
              dot={false}
            />
            <Line
              dataKey="ideal"
              name="Ideal"
              stroke={token('muted-foreground')}
              strokeDasharray="4 4"
              dot={false}
            />
          </LineChart>
        </ChartCard>

        <ChartCard
          title="Velocity"
          label="Tasks and story points completed per week, last 8 weeks"
          isLoading={velocity.isLoading}
          error={velocity.error}
          onRetry={() => void velocity.refetch()}
        >
          <BarChart data={velocity.data}>
            <CartesianGrid {...grid} />
            <XAxis dataKey="weekStart" tickFormatter={short} {...axis} />
            <YAxis allowDecimals={false} width={32} {...axis} />
            <Tooltip {...tooltip} labelFormatter={(d: string) => `Week of ${short(d)}`} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar
              dataKey="completedTasks"
              name="Tasks"
              fill={token('chart-2')}
              radius={[4, 4, 0, 0]}
            />
            <Bar
              dataKey="completedPoints"
              name="Points"
              fill={token('chart-4')}
              radius={[4, 4, 0, 0]}
            />
          </BarChart>
        </ChartCard>

        <ChartCard
          title="Tasks by stage"
          label={s?.tasksByStage.map((x) => `${x.name}: ${x.count}`).join(', ') ?? ''}
          isLoading={summary.isLoading}
          error={summary.error}
          onRetry={() => void summary.refetch()}
          isEmpty={!s?.totalTasks}
        >
          <BarChart data={s?.tasksByStage}>
            <XAxis dataKey="name" {...axis} />
            <YAxis allowDecimals={false} width={32} {...axis} />
            <Tooltip {...tooltip} />
            <Bar dataKey="count" name="Tasks" fill={token('chart-2')} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ChartCard>

        <ChartCard
          title="Tasks by priority"
          label={
            s?.tasksByPriority.map((x) => `${enumLabel(x.priority)}: ${x.count}`).join(', ') ?? ''
          }
          isLoading={summary.isLoading}
          error={summary.error}
          onRetry={() => void summary.refetch()}
          isEmpty={!s?.totalTasks}
        >
          <BarChart data={s?.tasksByPriority.map((x) => ({ ...x, name: enumLabel(x.priority) }))}>
            <XAxis dataKey="name" {...axis} />
            <YAxis allowDecimals={false} width={32} {...axis} />
            <Tooltip {...tooltip} />
            <Bar dataKey="count" name="Tasks" fill={token('chart-3')} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ChartCard>
      </div>

      {s && s.tasksByAssignee.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">By assignee</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="py-2 font-medium">Member</th>
                  <th className="py-2 text-right font-medium">Open</th>
                  <th className="py-2 text-right font-medium">Done</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {s.tasksByAssignee.map((r) => (
                  <tr key={r.user.id}>
                    <th scope="row" className="py-2 text-left font-normal">
                      <span className="flex items-center gap-2">
                        <UserAvatar user={r.user} size="sm" decorative />
                        {r.user.name}
                      </span>
                    </th>
                    <td className="py-2 text-right tabular-nums">{r.open}</td>
                    <td className="py-2 text-right tabular-nums">{r.done}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
