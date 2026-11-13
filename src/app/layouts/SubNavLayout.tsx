import { NavLink, Outlet } from 'react-router-dom';
import { cn } from '@/lib/utils';

export interface SubNavItem {
  to: string;
  label: string;
}

/** Section layout with horizontal tabs (Settings, Admin). */
export function SubNavLayout({ label, items }: { label: string; items: SubNavItem[] }) {
  return (
    <>
      <nav aria-label={label} className="-mt-2 mb-6 flex gap-1 overflow-x-auto border-b">
        {items.map((i) => (
          <NavLink
            key={i.to}
            to={i.to}
            className={({ isActive }) =>
              cn(
                '-mb-px shrink-0 border-b-2 border-transparent px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                isActive && 'border-primary text-foreground',
              )
            }
          >
            {i.label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </>
  );
}
