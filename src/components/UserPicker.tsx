import { Check, ChevronsUpDown } from 'lucide-react';
import { useState } from 'react';
import { UserAvatar } from '@/components/UserAvatar';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import type { UserSummary } from '@/types/api';

interface UserPickerProps {
  users: UserSummary[];
  value: string[];
  onChange: (ids: string[]) => void;
  /** Single-select closes on pick and replaces the value. */
  multiple?: boolean;
  placeholder?: string;
  id?: string;
  disabled?: boolean;
  'aria-invalid'?: boolean;
}

export function UserPicker({
  users,
  value,
  onChange,
  multiple = true,
  placeholder = 'Select people',
  id,
  disabled,
  ...aria
}: UserPickerProps) {
  const [open, setOpen] = useState(false);
  const selected = users.filter((u) => value.includes(u.id));
  const toggle = (uid: string) => {
    if (!multiple) {
      onChange([uid]);
      setOpen(false);
    } else onChange(value.includes(uid) ? value.filter((v) => v !== uid) : [...value, uid]);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className="h-auto min-h-9 w-full justify-between font-normal"
          {...aria}
        >
          <span className="flex flex-wrap items-center gap-1">
            {selected.length === 0 && <span className="text-muted-foreground">{placeholder}</span>}
            {selected.map((u) => (
              <span
                key={u.id}
                className="inline-flex items-center gap-1 rounded bg-secondary px-1.5 py-0.5 text-xs"
              >
                <UserAvatar user={u} size="xs" decorative /> {u.name}
              </span>
            ))}
          </span>
          <ChevronsUpDown className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] min-w-64 p-0">
        <Command>
          <CommandInput placeholder="Search people…" />
          <CommandList>
            <CommandEmpty>No one found.</CommandEmpty>
            <CommandGroup>
              {users.map((u) => (
                <CommandItem
                  key={u.id}
                  value={`${u.name} ${u.email}`}
                  onSelect={() => toggle(u.id)}
                >
                  <UserAvatar user={u} size="sm" decorative />
                  <span className="flex-1 truncate">{u.name}</span>
                  <Check
                    className={cn('size-4', value.includes(u.id) ? 'opacity-100' : 'opacity-0')}
                    aria-hidden
                  />
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
