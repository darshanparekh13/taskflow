import { QueryClientProvider } from '@tanstack/react-query';
import { useEffect, type ReactNode } from 'react';
import { toast, Toaster } from 'sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { API_MODE } from '@/lib/apiClient';
import { queryClient } from '@/lib/queryClient';
import { useSession } from '@/stores/session';
import { useUi } from '@/stores/ui';

function useThemeClass() {
  const theme = useUi((s) => s.theme);
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () =>
      document.documentElement.classList.toggle(
        'dark',
        theme === 'dark' || (theme === 'system' && media.matches),
      );
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [theme]);
  return theme;
}

/** Drop every cached query when the session ends (logout or failed refresh). */
function useClearCacheOnSignOut() {
  useEffect(
    () =>
      useSession.subscribe((s, prev) => {
        if (prev.user && !s.user) queryClient.clear();
      }),
    [],
  );
}

/** Mock mode has no mailbox: "emails" (password reset) arrive as a toast with the link. */
function useMockEmailToasts() {
  useEffect(() => {
    if (API_MODE !== 'mock') return;
    const onEmail = (e: Event) => {
      const { to, subject, link } = (
        e as CustomEvent<{ to: string; subject: string; link: string }>
      ).detail;
      toast.info(subject, {
        description: `Mock email to ${to}`,
        duration: 30_000,
        action: { label: 'Open link', onClick: () => window.location.assign(link) },
      });
    };
    window.addEventListener('taskflow:mock-email', onEmail);
    return () => window.removeEventListener('taskflow:mock-email', onEmail);
  }, []);
}

export function Providers({ children }: { children: ReactNode }) {
  const theme = useThemeClass();
  useClearCacheOnSignOut();
  useMockEmailToasts();
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider delayDuration={300}>{children}</TooltipProvider>
      <Toaster richColors closeButton position="bottom-right" theme={theme} />
    </QueryClientProvider>
  );
}
