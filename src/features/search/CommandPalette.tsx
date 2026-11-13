import { useQuery } from '@tanstack/react-query';
import { FolderKanban, Loader2, MessageSquare, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { UserAvatar } from '@/components/UserAvatar';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { NAV_MAIN } from '@/app/nav';
import { TypeIcon } from '@/features/tasks/components/TaskBits';
import { api } from '@/lib/apiClient';
import type { SearchResult } from '@/types/api';

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Cmd/Ctrl+K: quick navigation plus GET /search across projects, tasks and people. */
export function CommandPalette({ open, onOpenChange }: Props) {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const term = useDebounced(q.trim(), 200);
  const { data, isFetching } = useQuery({
    queryKey: ['search', term],
    queryFn: () =>
      api.get<SearchResult>('/search', { q: term, types: 'project,task,user,message' }),
    enabled: open && term.length > 0,
    staleTime: 10_000,
  });
  useEffect(() => {
    if (!open) setQ('');
  }, [open]);

  const go = (to: string) => {
    onOpenChange(false);
    navigate(to);
  };
  const pages = NAV_MAIN.filter((n) => n.label.toLowerCase().includes(q.toLowerCase()));
  const hits =
    term && data
      ? data.projects.length + data.tasks.length + data.users.length + data.messages.length
      : 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="top-[15%] max-w-xl translate-y-0 gap-0 overflow-hidden p-0">
        <DialogTitle className="sr-only">Search</DialogTitle>
        <DialogDescription className="sr-only">
          Search projects, tasks and people, or jump to a page
        </DialogDescription>
        {/* server results are already filtered: cmdk must not re-filter them */}
        <Command shouldFilter={false} label="Search">
          <CommandInput
            value={q}
            onValueChange={setQ}
            placeholder="Search projects, tasks, people…"
          />
          <CommandList className="max-h-[60vh]">
            {isFetching && (
              <div
                className="flex items-center gap-2 px-3 py-2 text-xs text-muted-foreground"
                role="status"
              >
                <Loader2 className="size-3.5 animate-spin" /> Searching…
              </div>
            )}
            {term && !isFetching && hits === 0 && pages.length === 0 && (
              <CommandEmpty>No results for “{term}”.</CommandEmpty>
            )}
            {pages.length > 0 && (
              <CommandGroup heading="Go to">
                {pages.map((p) => (
                  <CommandItem key={p.to} value={`page-${p.to}`} onSelect={() => go(p.to)}>
                    <p.icon className="size-4 text-muted-foreground" /> {p.label}
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {!!data?.projects.length && term && (
              <CommandGroup heading="Projects">
                {data.projects.map((p) => (
                  <CommandItem
                    key={p.id}
                    value={`project-${p.id}`}
                    onSelect={() => go(`/projects/${p.id}`)}
                  >
                    <FolderKanban className="size-4" style={{ color: p.color }} /> {p.name}
                    <span className="ml-auto text-xs text-muted-foreground">{p.key}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {!!data?.tasks.length && term && (
              <CommandGroup heading="Tasks">
                {data.tasks.map((t) => (
                  <CommandItem
                    key={t.id}
                    value={`task-${t.id}`}
                    onSelect={() => go(`/projects/${t.projectId}/board?task=${t.id}`)}
                  >
                    <TypeIcon type={t.type} />
                    <span className="w-16 shrink-0 font-mono text-xs text-muted-foreground">
                      {t.key}
                    </span>
                    <span className="truncate">{t.title}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {!!data?.users.length && term && (
              <CommandGroup heading="People">
                {data.users.map((u) => (
                  <CommandItem
                    key={u.id}
                    value={`user-${u.id}`}
                    onSelect={() => go(`/team?q=${encodeURIComponent(u.name)}`)}
                  >
                    <UserAvatar user={u} size="xs" decorative /> {u.name}
                    <span className="ml-auto truncate text-xs text-muted-foreground">
                      {u.email}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {!!data?.messages.length && term && (
              <CommandGroup heading="Messages">
                {data.messages.map((m) => (
                  <CommandItem
                    key={m.id}
                    value={`message-${m.id}`}
                    onSelect={() => go(`/messages/${m.channelId}`)}
                  >
                    <MessageSquare className="size-4 text-muted-foreground" />
                    <span className="shrink-0 text-xs font-medium">{m.sender.name}</span>
                    <span className="truncate text-muted-foreground">{m.body}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
        <p className="flex items-center gap-2 border-t px-3 py-2 text-xs text-muted-foreground">
          <Search className="size-3" aria-hidden /> ↑↓ to move · Enter to open · Esc to close
        </p>
      </DialogContent>
    </Dialog>
  );
}
