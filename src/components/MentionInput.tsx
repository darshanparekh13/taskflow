import { forwardRef, useId, useState, type KeyboardEvent } from 'react';
import { UserAvatar } from '@/components/UserAvatar';
import { Textarea } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import type { UserSummary } from '@/types/api';

interface Props {
  value: string;
  onChange: (value: string) => void;
  people: UserSummary[];
  /** Enter submits (Shift+Enter = newline) when set. */
  onSubmit?: () => void;
  label: string;
  placeholder?: string;
  rows?: number;
  disabled?: boolean;
  className?: string;
}

/**
 * Textarea with an @mention picker: typing "@" + letters lists matching people; ↑/↓ + Enter/Tab
 * inserts "@Full Name ". Used by task comments and chat.
 */
export const MentionInput = forwardRef<HTMLTextAreaElement, Props>(function MentionInput(
  { value, onChange, people, onSubmit, label, placeholder, rows = 2, disabled, className },
  ref,
) {
  const [query, setQuery] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const [caret, setCaret] = useState(0);
  const listId = useId();
  const matches =
    query === null
      ? []
      : people.filter((p) => p.name.toLowerCase().includes(query.toLowerCase())).slice(0, 6);
  const open = matches.length > 0;

  const track = (text: string, pos: number) => {
    const m = /(^|\s)@([\w’'-]{0,20})$/.exec(text.slice(0, pos));
    setQuery(m ? m[2]! : null);
    setActive(0);
    setCaret(pos);
  };

  const pick = (person: UserSummary) => {
    const before = value.slice(0, caret).replace(/@[\w’'-]*$/, `@${person.name} `);
    onChange(before + value.slice(caret));
    setQuery(null);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (open) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        setActive((i) => (i + (e.key === 'ArrowDown' ? 1 : matches.length - 1)) % matches.length);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        pick(matches[active]!);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setQuery(null);
        return;
      }
    }
    if (onSubmit && e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      onSubmit();
    }
  };

  return (
    <div className={cn('relative', className)}>
      <Textarea
        ref={ref}
        aria-label={label}
        rows={rows}
        value={value}
        disabled={disabled}
        placeholder={placeholder}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        onChange={(e) => {
          onChange(e.target.value);
          track(e.target.value, e.target.selectionStart);
        }}
        onKeyDown={onKeyDown}
        onBlur={() => setTimeout(() => setQuery(null), 150)}
        className="resize-none"
      />
      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Mention someone"
          className="absolute bottom-full left-0 z-50 mb-1 w-64 rounded-md border bg-popover p-1 shadow-raised"
        >
          {matches.map((p, i) => (
            <li
              key={p.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(p);
              }}
              className={cn(
                'flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm',
                i === active && 'bg-accent',
              )}
            >
              <UserAvatar user={p} size="xs" decorative /> {p.name}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
});
