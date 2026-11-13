import { CheckSquare, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { Fragment } from 'react';
import { NavLink } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useCan } from '@/features/auth/hooks';
import { useFavoriteProjects } from '@/features/projects/hooks';
import { cn } from '@/lib/utils';
import { NAV_FOOTER, NAV_MAIN, type NavItem } from '../nav';

interface SidebarProps {
  collapsed?: boolean;
  onToggle?: () => void;
  onNavigate?: () => void;
}

function NavEntry({
  item,
  collapsed,
  onNavigate,
}: {
  item: NavItem;
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const link = (
    <NavLink
      to={item.to}
      end={item.to === '/'}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          'flex h-9 items-center gap-3 rounded-md px-2.5 text-sm font-medium text-sidebar-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          isActive && 'bg-accent text-foreground',
          collapsed && 'justify-center px-0',
        )
      }
    >
      <item.icon className="size-4 shrink-0" aria-hidden />
      {collapsed ? <span className="sr-only">{item.label}</span> : item.label}
    </NavLink>
  );
  if (!collapsed) return link;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right">{item.label}</TooltipContent>
    </Tooltip>
  );
}

function FavoriteProjects({ onNavigate }: { onNavigate?: () => void }) {
  const { data } = useFavoriteProjects();
  if (!data?.length) return null;
  return (
    <ul aria-label="Favorite projects" className="mb-1 ml-4 border-l pl-2">
      {data.map((p) => (
        <li key={p.id}>
          <NavLink
            to={`/projects/${p.id}`}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'flex h-8 items-center gap-2 rounded-md px-2 text-sm text-sidebar-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                isActive && 'bg-accent text-foreground',
              )
            }
          >
            <span
              className="size-2 shrink-0 rounded-full"
              style={{ backgroundColor: p.color }}
              aria-hidden
            />
            <span className="truncate">{p.name}</span>
          </NavLink>
        </li>
      ))}
    </ul>
  );
}

export function Sidebar({ collapsed, onToggle, onNavigate }: SidebarProps) {
  const can = useCan();
  const visible = (items: NavItem[]) => items.filter((i) => !i.visible || i.visible(can));

  return (
    <div className="flex h-full flex-col bg-sidebar">
      <div className={cn('flex h-14 items-center gap-2 px-4', collapsed && 'justify-center px-0')}>
        <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
          <CheckSquare className="size-4" aria-hidden />
        </span>
        {!collapsed && <span className="font-semibold">TaskFlow</span>}
      </div>
      <nav aria-label="Main" className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-2 py-2">
        {visible(NAV_MAIN).map((item) => (
          <Fragment key={item.to}>
            <NavEntry item={item} collapsed={collapsed} onNavigate={onNavigate} />
            {item.to === '/projects' && !collapsed && <FavoriteProjects onNavigate={onNavigate} />}
          </Fragment>
        ))}
      </nav>
      <nav aria-label="Account" className="flex flex-col gap-0.5 border-t px-2 py-2">
        {visible(NAV_FOOTER).map((item) => (
          <NavEntry key={item.to} item={item} collapsed={collapsed} onNavigate={onNavigate} />
        ))}
        {onToggle && (
          <Button
            variant="ghost"
            size="sm"
            className={cn(
              'mt-1 justify-start gap-3 px-2.5 text-muted-foreground',
              collapsed && 'justify-center px-0',
            )}
            onClick={onToggle}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
            {!collapsed && 'Collapse'}
          </Button>
        )}
      </nav>
    </div>
  );
}
