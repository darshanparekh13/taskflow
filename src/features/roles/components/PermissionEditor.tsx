import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/misc';
import type { Permission, Role } from '@/types/api';
import { useUpdateRole } from '../hooks';

interface PermissionEditorProps {
  role: Role;
  permissions: Permission[];
  readOnly: boolean;
  onDelete: () => void;
}

export function PermissionEditor({ role, permissions, readOnly, onDelete }: PermissionEditorProps) {
  const update = useUpdateRole();
  const [selected, setSelected] = useState(() => new Set(role.permissions));
  useEffect(() => setSelected(new Set(role.permissions)), [role]);

  const dirty =
    selected.size !== role.permissions.length || role.permissions.some((p) => !selected.has(p));
  const toggle = (key: string, on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-4 space-y-0">
        <div>
          <CardTitle className="flex items-center gap-2">
            {role.name}
            {role.isSystem ? (
              <Badge variant="secondary">System</Badge>
            ) : (
              <Badge variant="outline">Custom</Badge>
            )}
          </CardTitle>
          <CardDescription className="mt-1.5">
            {role.description || 'No description'}
          </CardDescription>
        </div>
        {!readOnly && !role.isSystem && (
          <Button variant="outline" size="sm" className="text-destructive" onClick={onDelete}>
            Delete
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {!role.isSystem && (
          <p className="mb-4 rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
            Custom roles cannot be assigned to users yet (API_SPEC: users only carry a system role).
          </p>
        )}
        <fieldset disabled={readOnly} className="grid gap-1">
          <legend className="sr-only">Permissions for {role.name}</legend>
          {permissions.map((p) => (
            <label
              key={p.key}
              className="flex cursor-pointer items-start gap-3 rounded-md p-2 hover:bg-muted/60 has-[:disabled]:cursor-default"
            >
              <Checkbox
                className="mt-0.5"
                checked={selected.has(p.key)}
                onCheckedChange={(v) => toggle(p.key, v === true)}
              />
              <span>
                <span className="block font-mono text-xs">{p.key}</span>
                <span className="text-sm text-muted-foreground">{p.description}</span>
              </span>
            </label>
          ))}
        </fieldset>
        {!readOnly && (
          <div className="mt-4 flex justify-end gap-2">
            <Button
              variant="outline"
              disabled={!dirty}
              onClick={() => setSelected(new Set(role.permissions))}
            >
              Reset
            </Button>
            <Button
              disabled={!dirty || update.isPending}
              onClick={() => update.mutate({ id: role.id, body: { permissions: [...selected] } })}
            >
              Save permissions
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
