import { ShieldOff } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, Navigate, Outlet, useLocation, useSearchParams } from 'react-router-dom';
import { EmptyState } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { useCan } from '@/features/auth/hooks';
import type { AnyPermission } from '@/lib/permissions';
import { useSession } from '@/stores/session';

/** Signed-in area. Session loss (logout, failed refresh) bounces to /login?redirect=… */
export function RequireAuth() {
  const signedIn = useSession((s) => !!s.user && !!s.tokens);
  const location = useLocation();
  if (!signedIn) {
    const redirect = location.pathname + location.search;
    return (
      <Navigate
        to={redirect === '/' ? '/login' : `/login?redirect=${encodeURIComponent(redirect)}`}
        replace
      />
    );
  }
  return <Outlet />;
}

/** Only allow in-app redirects (no open redirect via ?redirect=https://…). */
const safeRedirect = (v: string | null) => (v?.startsWith('/') && !v.startsWith('//') ? v : '/');

/**
 * Login/register pages are for signed-out users only. This is also the single place that sends a
 * user onward after signing in (honouring ?redirect=), so pages never race it with navigate().
 */
export function RequireGuest() {
  const signedIn = useSession((s) => !!s.user && !!s.tokens);
  const [params] = useSearchParams();
  return signedIn ? <Navigate to={safeRedirect(params.get('redirect'))} replace /> : <Outlet />;
}

export function Forbidden() {
  return (
    <EmptyState
      icon={ShieldOff}
      title="You don't have access to this page"
      description="Ask an administrator if you think you should."
      action={
        <Button asChild variant="outline">
          <Link to="/">Go to dashboard</Link>
        </Button>
      }
    />
  );
}

/** Shows children only if the user has any of the given permissions. */
export function RequirePermission({
  any,
  children,
}: {
  any: AnyPermission[];
  children?: ReactNode;
}) {
  const can = useCan();
  if (!any.some((p) => can(p))) return <Forbidden />;
  return children ?? <Outlet />;
}

/** /admin lands on the first admin page the user may open. */
export function AdminIndex() {
  const can = useCan();
  return <Navigate to={can('user.update') ? 'users' : 'roles'} replace />;
}
