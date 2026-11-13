import { useEffect, useState } from 'react';
import { ErrorState } from '@/components/ErrorState';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/checkbox';
import { Skeleton } from '@/components/ui/misc';
import { enumLabel } from '@/lib/formatters';
import { NOTIFICATION_TYPES, type NotificationPreferences } from '@/types/api';
import { useNotificationPrefs, useSaveNotificationPrefs } from '../hooks';

const CHANNELS = [
  ['inApp', 'In-app'],
  ['email', 'Email'],
] as const;

export function Component() {
  const { data, isLoading, error, refetch } = useNotificationPrefs();
  const save = useSaveNotificationPrefs();
  const [draft, setDraft] = useState<NotificationPreferences | null>(null);
  useEffect(() => setDraft(data ?? null), [data]);

  if (error)
    return <ErrorState message="Could not load preferences." onRetry={() => void refetch()} />;
  if (isLoading || !draft || !data) return <Skeleton className="mx-auto h-96 max-w-3xl" />;
  const dirty = JSON.stringify(draft) !== JSON.stringify(data);

  return (
    <Card className="mx-auto max-w-3xl">
      <CardHeader>
        <CardTitle>Notification preferences</CardTitle>
        <CardDescription>
          Choose what reaches you and where. Email delivery is simulated in demo mode.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <table className="w-full text-sm">
          <caption className="sr-only">Notification channels per event type</caption>
          <thead>
            <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
              <th className="py-2 font-medium">Event</th>
              {CHANNELS.map(([, label]) => (
                <th key={label} className="w-24 py-2 text-center font-medium">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {NOTIFICATION_TYPES.map((t) => (
              <tr key={t}>
                <th scope="row" className="py-3 text-left font-normal">
                  {enumLabel(t)}
                </th>
                {CHANNELS.map(([ch, label]) => (
                  <td key={ch} className="text-center">
                    <Switch
                      aria-label={`${enumLabel(t)} – ${label}`}
                      checked={draft[t][ch]}
                      onCheckedChange={(v) => setDraft({ ...draft, [t]: { ...draft[t], [ch]: v } })}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" disabled={!dirty} onClick={() => setDraft(data)}>
            Reset
          </Button>
          <Button disabled={!dirty || save.isPending} onClick={() => save.mutate(draft)}>
            Save preferences
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
