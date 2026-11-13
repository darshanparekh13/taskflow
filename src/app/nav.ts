import {
  Bell,
  CheckSquare,
  Clock,
  FileText,
  FolderKanban,
  LayoutDashboard,
  MessageSquare,
  PieChart,
  Settings,
  Shield,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { useCan } from '@/features/auth/hooks';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Hidden from the menu when false (role-based menu). */
  visible?: (can: ReturnType<typeof useCan>) => boolean;
}

export const NAV_MAIN: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/my-tasks', label: 'My Tasks', icon: CheckSquare },
  { to: '/projects', label: 'Projects', icon: FolderKanban },
  { to: '/messages', label: 'Messages', icon: MessageSquare },
  { to: '/notifications', label: 'Notifications', icon: Bell },
  { to: '/time', label: 'Time', icon: Clock },
  { to: '/reports', label: 'Reports', icon: PieChart },
  { to: '/files', label: 'Files', icon: FileText },
  { to: '/team', label: 'Team', icon: Users },
];

export const NAV_FOOTER: NavItem[] = [
  { to: '/settings', label: 'Settings', icon: Settings },
  {
    to: '/admin',
    label: 'Admin',
    icon: Shield,
    // Admin area is for admins only; MANAGER keeps API-level role.read (§5) but gets no Admin UI.
    visible: (can) => can('user.update') || can('role.manage'),
  },
];
