import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { PriorityBadge } from '@/components/Badges';
import { Markdown } from '@/components/Markdown';
import { AvatarStack, UserAvatar } from '@/components/UserAvatar';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/misc';
import { useProjectMembers } from '@/features/members/hooks';
import { useStages } from '@/features/stages/hooks';
import { formatDate } from '@/lib/formatters';
import { useProjectContext } from '../context';

const money = (amount: number, currency: string | null) =>
  new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: currency ?? 'USD',
    maximumFractionDigits: 0,
  }).format(amount);

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium">{children}</dd>
    </div>
  );
}

export function Component() {
  const { project: p } = useProjectContext();
  const stages = useStages(p.id);
  const members = useProjectMembers(p.id);
  const maxCount = Math.max(1, ...(stages.data ?? []).map((s) => s.taskCount));

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>About</CardTitle>
          </CardHeader>
          <CardContent>
            {p.description ? (
              <Markdown>{p.description}</Markdown>
            ) : (
              <p className="text-sm text-muted-foreground">No description yet.</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Tasks by stage</CardTitle>
          </CardHeader>
          <CardContent>
            {stages.isLoading ? (
              <Skeleton className="h-32" />
            ) : (
              <ul className="space-y-3">
                {stages.data?.map((s) => (
                  <li
                    key={s.id}
                    className="grid grid-cols-[120px_1fr_32px] items-center gap-3 text-sm"
                  >
                    <span className="truncate">{s.name}</span>
                    <span className="h-2 overflow-hidden rounded-full bg-muted">
                      <span
                        className="block h-full rounded-full"
                        style={{
                          width: `${(s.taskCount / maxCount) * 100}%`,
                          backgroundColor: s.color,
                        }}
                      />
                    </span>
                    <span className="text-right tabular-nums text-muted-foreground">
                      {s.taskCount}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="divide-y">
              <Fact label="Owner">
                <span className="inline-flex items-center gap-2">
                  <UserAvatar user={p.owner} size="sm" decorative /> {p.owner.name}
                </span>
              </Fact>
              <Fact label="Priority">
                <PriorityBadge priority={p.priority} />
              </Fact>
              <Fact label="Start">{formatDate(p.startDate)}</Fact>
              <Fact label="Due">{formatDate(p.dueDate)}</Fact>
              <Fact label="Tasks">
                {p.completedTaskCount} / {p.taskCount} done
              </Fact>
              {p.budget !== null && <Fact label="Budget">{money(p.budget, p.currency)}</Fact>}
              <Fact label="Created">{formatDate(p.createdAt)}</Fact>
            </dl>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle>Members</CardTitle>
            <Link to="members" className="text-sm text-primary hover:underline">
              View all ({p.memberCount})
            </Link>
          </CardHeader>
          <CardContent>
            {members.data ? (
              <AvatarStack users={members.data.map((m) => m.user)} max={8} size="md" />
            ) : (
              <Skeleton className="h-8" />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
