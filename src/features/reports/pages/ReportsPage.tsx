import { format, subDays } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/PageHeader';
import { useCan } from '@/features/auth/hooks';
import { useListParams } from '@/lib/url-state';
import { ProjectReports } from '../components/ProjectReports';
import { TeamReports } from '../components/TeamReports';
import { REPORT_KEYS } from '../types';

/** Project reports for every member; team workload/time (and export) need `report.view`. */
export function Component() {
  const can = useCan();
  const state = useListParams(REPORT_KEYS);
  const { params, set } = state;
  const team = can('report.view');
  const tab = team && params.tab === 'team' ? 'team' : 'project';
  const today = format(new Date(), 'yyyy-MM-dd');
  const from = params.from ?? format(subDays(new Date(), 29), 'yyyy-MM-dd');
  const to = params.to ?? today;

  return (
    <>
      <PageHeader
        title="Reports"
        description="Progress, throughput, workload and time across your projects."
        actions={
          <div className="flex flex-wrap items-end gap-2">
            <div className="grid gap-1">
              <Label htmlFor="report-from" className="text-xs">
                From
              </Label>
              <Input
                id="report-from"
                type="date"
                value={from}
                max={to}
                onChange={(e) => e.target.value && set({ from: e.target.value })}
                className="w-40"
              />
            </div>
            <div className="grid gap-1">
              <Label htmlFor="report-to" className="text-xs">
                To
              </Label>
              <Input
                id="report-to"
                type="date"
                value={to}
                min={from}
                onChange={(e) => e.target.value && set({ to: e.target.value })}
                className="w-40"
              />
            </div>
          </div>
        }
      />
      {team && (
        <div className="mb-6 flex w-fit rounded-md border p-0.5" role="group" aria-label="Report">
          {(
            [
              ['project', 'Project'],
              ['team', 'Workload & time'],
            ] as const
          ).map(([v, l]) => (
            <Button
              key={v}
              size="sm"
              variant={tab === v ? 'secondary' : 'ghost'}
              aria-pressed={tab === v}
              onClick={() => set({ tab: v === 'project' ? undefined : v })}
            >
              {l}
            </Button>
          ))}
        </div>
      )}
      {tab === 'team' ? (
        <TeamReports state={state} from={from} to={to} />
      ) : (
        <ProjectReports state={state} from={from} to={to} canExport={team} />
      )}
    </>
  );
}
