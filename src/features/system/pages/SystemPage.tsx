import { RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ErrorState } from '@/components/ErrorState';
import { PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/misc';
import { API_BASE_URL, API_MODE } from '@/lib/apiClient';
import {
  useMockSettings,
  useResetDemoData,
  useUpdateMockSettings,
  type MockSettings,
} from '../hooks';

function Toggle({
  id,
  label,
  hint,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div>
        <Label htmlFor={id}>{label}</Label>
        <p className="text-sm text-muted-foreground">{hint}</p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

/** Uncontrolled; commits on blur. Keyed by value so it resets when the server clamps it. */
function NumberField({
  id,
  label,
  value,
  min,
  max,
  step,
  onCommit,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onCommit: (v: number) => void;
}) {
  return (
    <div className="grid gap-1">
      <Label htmlFor={id} className="text-xs">
        {label}
      </Label>
      <Input
        key={value}
        id={id}
        type="number"
        defaultValue={value}
        min={min}
        max={max}
        step={step}
        className="w-32"
        onBlur={(e) => {
          const v = Number(e.target.value);
          if (e.target.value !== '' && Number.isFinite(v) && v !== value)
            onCommit(Math.min(max, Math.max(min, v)));
        }}
      />
    </div>
  );
}

function MockControls() {
  const { data, isLoading, error, refetch } = useMockSettings();
  const update = useUpdateMockSettings();
  const reset = useResetDemoData();
  const [confirm, setConfirm] = useState(false);
  const set = (patch: Partial<MockSettings>) => update.mutate(patch);

  if (error)
    return <ErrorState message="Could not load mock settings." onRetry={() => void refetch()} />;
  if (isLoading || !data) return <Skeleton className="h-72" />;
  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Mock backend</CardTitle>
          <CardDescription>
            Saved in this browser. Useful for demos and for checking loading and error states.
          </CardDescription>
        </CardHeader>
        <CardContent className="divide-y">
          <div>
            <Toggle
              id="mock-latency"
              label="Simulated latency"
              hint="Delay every request by a random amount in the range below."
              checked={data.latencyEnabled}
              onChange={(v) => set({ latencyEnabled: v })}
            />
            {data.latencyEnabled && (
              <div className="flex flex-wrap gap-4 pb-3">
                <NumberField
                  id="mock-min"
                  label="Min (ms)"
                  value={data.minLatencyMs}
                  min={0}
                  max={10000}
                  onCommit={(v) => set({ minLatencyMs: v })}
                />
                <NumberField
                  id="mock-max"
                  label="Max (ms)"
                  value={data.maxLatencyMs}
                  min={0}
                  max={10000}
                  onCommit={(v) => set({ maxLatencyMs: v })}
                />
              </div>
            )}
          </div>
          <div>
            <Toggle
              id="mock-failures"
              label="Random failures"
              hint="Fail a share of requests with INTERNAL_ERROR."
              checked={data.failuresEnabled}
              onChange={(v) => set({ failuresEnabled: v })}
            />
            {data.failuresEnabled && (
              <div className="pb-3">
                <NumberField
                  id="mock-rate"
                  label="Failure rate (0–1)"
                  value={data.failureRate}
                  min={0}
                  max={1}
                  step={0.05}
                  onCommit={(v) => set({ failureRate: v })}
                />
              </div>
            )}
          </div>
          <Toggle
            id="mock-realtime"
            label="Simulated teammates"
            hint="Other users chat, react and move tasks. Applies after a page reload."
            checked={data.simulateRealtime}
            onChange={(v) => set({ simulateRealtime: v })}
          />
        </CardContent>
      </Card>
      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle className="text-base">Reset demo data</CardTitle>
          <CardDescription>
            Replace everything with the original seed: projects, tasks, chat, files and time.
            Everyone is signed out.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="destructive" onClick={() => setConfirm(true)}>
            <RotateCcw /> Reset demo data
          </Button>
        </CardContent>
      </Card>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Reset all demo data?"
        description="All changes made in this browser are lost and you will be signed out."
        confirmLabel="Reset"
        pending={reset.isPending}
        onConfirm={() => reset.mutate()}
      />
    </>
  );
}

export function Component() {
  return (
    <>
      <PageHeader title="System" description="Environment and backend controls." />
      <div className="max-w-3xl space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Environment</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
              <dt className="text-muted-foreground">API mode</dt>
              <dd className="font-medium">
                {API_MODE === 'mock' ? 'Mock (in-browser)' : 'Real HTTP'}
              </dd>
              <dt className="text-muted-foreground">API base URL</dt>
              <dd className="font-mono text-xs">{API_BASE_URL}</dd>
            </dl>
          </CardContent>
        </Card>
        {API_MODE === 'mock' ? (
          <MockControls />
        ) : (
          <p className="text-sm text-muted-foreground">
            Latency, failure simulation and demo reset are available in mock mode only.
          </p>
        )}
      </div>
    </>
  );
}
