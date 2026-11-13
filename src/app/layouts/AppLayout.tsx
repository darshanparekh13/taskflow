import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Dialog, DialogTitle, SheetContent } from '@/components/ui/dialog';
import { useMeSync } from '@/features/auth/hooks';
import { RealtimeBridge } from '../RealtimeBridge';
import { cn } from '@/lib/utils';
import { useUi } from '@/stores/ui';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';

export function AppLayout() {
  const collapsed = useUi((s) => s.sidebarCollapsed);
  const toggle = useUi((s) => s.toggleSidebar);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { pathname } = useLocation();
  useMeSync();

  return (
    <div className="flex min-h-screen">
      <RealtimeBridge />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:shadow-raised"
      >
        Skip to content
      </a>
      <aside
        className={cn(
          'sticky top-0 hidden h-screen shrink-0 border-r transition-[width] duration-200 md:block',
          collapsed ? 'w-16' : 'w-60',
        )}
      >
        <Sidebar collapsed={collapsed} onToggle={toggle} />
      </aside>
      <Dialog open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-64 p-0" aria-describedby={undefined}>
          <DialogTitle className="sr-only">Navigation</DialogTitle>
          <Sidebar onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Dialog>
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar onOpenMobileNav={() => setMobileOpen(true)} />
        {/* key: reset scroll/focus per route */}
        <main id="main" key={pathname} className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
