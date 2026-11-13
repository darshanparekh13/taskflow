import { PageHeader } from '@/components/PageHeader';
import { useCurrentUser } from '@/features/auth/hooks';
import { ChangePasswordForm } from '../components/ChangePasswordForm';
import { ProfileForm } from '../components/ProfileForm';

export function Component() {
  const user = useCurrentUser();
  if (!user) return null;
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Profile & security"
        description="Manage your personal details and password."
      />
      <div className="grid gap-6">
        {/* key: re-init the form when the stored user changes (e.g. after /auth/me sync) */}
        <ProfileForm key={user.updatedAt} user={user} />
        <ChangePasswordForm />
      </div>
    </div>
  );
}
