import {
  AlertTriangle,
  CalendarClock,
  CalendarDays,
  Clock,
  FolderKanban,
  ListTodo,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, Cell, Tooltip, XAxis, YAxis } from 'recharts';
import { PriorityBadge } from '@/components/Badges';
import { ErrorState } from '@/components/ErrorState';
import { EmptyState, PageHeader } from '@/components/PageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/misc';
import { ActivityItem } from '@/features/activity/components/ActivityTimeline';
import { useCurrentUser } from '@/features/auth/hooks';
import { CATEGORY_COLORS, axis, tooltip } from '@/features/reports/chartTheme';
import { ChartCard, Kpi } from '@/features/reports/components/charts';
import { useDashboard } from '@/features/reports/hooks';
import { DueDate } from '@/features/tasks/components/TaskBits';
import { enumLabel } from '@/lib/formatters';

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
};

export function Component() {
  const me = useCurrentUser();
  const { data, isLoading, error, refetch } = useDashboard();

  return (
    <>
      <PageHeader
        title={`${greeting()}, ${me?.name.split(' ')[0] ?? ''}`}
        description="Here is what needs your attention."
      />
      {error ? (
        <ErrorState message="Could not load your dashboard." onRetry={() => void refetch()} />
      ) : isLoading || !data ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <Skeleton className="h-80" />
            <Skeleton className="h-80" />
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <Kpi label="My open tasks" value={data.myOpenTasks} icon={ListTodo} />
            <Kpi
              label="Overdue"
              value={data.overdueTasks}
              icon={AlertTriangle}
              tone={data.overdueTasks ? 'danger' : undefined}
            />
            <Kpi
              label="Due this week"
              value={data.dueThisWeek}
              icon={CalendarDays}
              tone={data.dueThisWeek ? 'warning' : undefined}
            />
            <Kpi label="Active projects" value={data.activeProjects} icon={FolderKanban} />
            <Kpi label="Hours this week" value={`${data.hoursLoggedThisWeek}h`} icon={Clock} />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <ChartCard
              title="My tasks by stage"
              label={data.tasksByStageCategory
                .map((c) => `${enumLabel(c.category)}: ${c.count}`)
                .join(', ')}
              isEmpty={data.tasksByStageCategory.every((c) => !c.count)}
            >
              <BarChart
                data={data.tasksByStageCategory.map((c) => ({ ...c, name: enumLabel(c.category) }))}
              >
                <XAxis dataKey="name" {...axis} />
                <YAxis allowDecimals={false} width={32} {...axis} />
                <Tooltip {...tooltip} />
                <Bar dataKey="count" name="Tasks" radius={[4, 4, 0, 0]}>
                  {data.tasksByStageCategory.map((c) => (
                    <Cell key={c.category} fill={CATEGORY_COLORS[c.category]} />
                  ))}
                </Bar>
              </BarChart>
            </ChartCard>

            <Card>
              <CardHeader className="flex-row items-center justify-between space-y-0">
                <CardTitle className="text-base">Upcoming deadlines</CardTitle>
                <Link to="/my-tasks" className="text-sm text-primary hover:underline">
                  All my tasks
                </Link>
              </CardHeader>
              <CardContent>
                {data.upcomingDeadlines.length === 0 ? (
                  <EmptyState
                    icon={CalendarClock}
                    title="Nothing due"
                    description="No upcoming deadlines on your open tasks."
                  />
                ) : (
                  <ul className="divide-y">
                    {data.upcomingDeadlines.map((t) => (
                      <li key={t.id} className="flex items-center gap-3 py-2.5 text-sm">
                        <Link
                          to={`/projects/${t.projectId}/board?task=${t.id}`}
                          className="min-w-0 flex-1 truncate hover:underline"
                        >
                          <span className="mr-2 font-mono text-xs text-muted-foreground">
                            {t.key}
                          </span>
                          {t.title}
                        </Link>
                        <PriorityBadge priority={t.priority} />
                        <DueDate task={t} className="shrink-0" />
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Recent activity</CardTitle>
            </CardHeader>
            <CardContent>
              {data.recentActivity.length === 0 ? (
                <p className="text-sm text-muted-foreground">No activity yet.</p>
              ) : (
                <ol className="divide-y" aria-label="Recent activity">
                  {data.recentActivity.map((a) => (
                    <ActivityItem key={a.id} entry={a} />
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </>
  );
}
