import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { avatarHue, initials } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import type { UserSummary } from '@/types/api';

const SIZES = {
  xs: 'h-5 w-5 text-[9px]',
  sm: 'h-6 w-6 text-[10px]',
  md: 'h-8 w-8 text-xs',
  lg: 'h-12 w-12 text-base',
};

interface UserAvatarProps {
  user: Pick<UserSummary, 'id' | 'name' | 'avatarUrl'>;
  size?: keyof typeof SIZES;
  className?: string;
  /** Set when the name is already shown as text next to the avatar (avoids double announcement). */
  decorative?: boolean;
}

export function UserAvatar({ user, size = 'md', className, decorative }: UserAvatarProps) {
  const hue = avatarHue(user.id);
  return (
    <Avatar
      className={cn(SIZES[size], className)}
      title={user.name}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : user.name}
      aria-hidden={decorative || undefined}
    >
      {user.avatarUrl && <AvatarImage src={user.avatarUrl} alt="" />}
      <AvatarFallback
        className="font-semibold text-white"
        style={{ backgroundColor: `hsl(${hue} 55% 48%)` }}
        aria-hidden
      >
        {initials(user.name)}
      </AvatarFallback>
    </Avatar>
  );
}

export function AvatarStack({
  users,
  max = 3,
  size = 'sm',
}: {
  users: UserSummary[];
  max?: number;
  size?: keyof typeof SIZES;
}) {
  const extra = users.length - max;
  return (
    <div className="flex -space-x-1.5">
      {users.slice(0, max).map((u) => (
        <UserAvatar key={u.id} user={u} size={size} className="ring-2 ring-background" />
      ))}
      {extra > 0 && (
        <span
          className={cn(
            SIZES[size],
            'flex items-center justify-center rounded-full bg-muted font-medium ring-2 ring-background',
          )}
          aria-label={`${extra} more`}
        >
          +{extra}
        </span>
      )}
    </div>
  );
}
