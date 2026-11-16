import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AdminIndex, RequireAuth, RequireGuest, RequirePermission } from './guards';
import { AppLayout } from './layouts/AppLayout';
import { SubNavLayout } from './layouts/SubNavLayout';
import { RouteError } from './RouteError';

export const router = createBrowserRouter([
  {
    errorElement: <RouteError />,
    children: [
      {
        element: <RequireGuest />,
        children: [
          { path: 'login', lazy: () => import('@/features/auth/pages/LoginPage') },
          { path: 'register', lazy: () => import('@/features/auth/pages/RegisterPage') },
          {
            path: 'forgot-password',
            lazy: () => import('@/features/auth/pages/ForgotPasswordPage'),
          },
          { path: 'reset-password', lazy: () => import('@/features/auth/pages/ResetPasswordPage') },
        ],
      },
      {
        element: <RequireAuth />,
        children: [
          {
            path: '/',
            element: <AppLayout />,
            errorElement: <RouteError />,
            children: [
              { index: true, lazy: () => import('@/features/dashboard/pages/DashboardPage') },
              { path: 'my-tasks', lazy: () => import('@/features/tasks/pages/MyTasksPage') },
              { path: 'tasks/:taskId', lazy: () => import('@/features/tasks/pages/TaskPage') },
              { path: 'projects', lazy: () => import('@/features/projects/pages/ProjectsPage') },
              {
                path: 'projects/:projectId',
                lazy: () => import('@/features/projects/pages/ProjectLayout'),
                children: [
                  {
                    index: true,
                    lazy: () => import('@/features/projects/pages/ProjectOverviewPage'),
                  },
                  { path: 'board', lazy: () => import('@/features/board/pages/BoardPage') },
                  { path: 'list', lazy: () => import('@/features/tasks/pages/ProjectListPage') },
                  { path: 'timeline', lazy: () => import('@/features/tasks/pages/TimelinePage') },
                  {
                    path: 'updates',
                    lazy: () => import('@/features/status-updates/pages/ProjectUpdatesPage'),
                  },
                  {
                    path: 'chat',
                    lazy: () => import('@/features/messaging/pages/ProjectChatPage'),
                  },
                  { path: 'files', lazy: () => import('@/features/files/pages/ProjectFilesPage') },
                  { path: 'time', lazy: () => import('@/features/time/pages/ProjectTimePage') },
                  {
                    path: 'activity',
                    lazy: () => import('@/features/activity/pages/ProjectActivityPage'),
                  },
                  {
                    path: 'members',
                    lazy: () => import('@/features/members/pages/ProjectMembersPage'),
                  },
                  {
                    path: 'settings',
                    lazy: () => import('@/features/projects/pages/ProjectSettingsPage'),
                  },
                ],
              },
              { path: 'messages', lazy: () => import('@/features/messaging/pages/MessagesPage') },
              {
                path: 'messages/:channelId',
                lazy: () => import('@/features/messaging/pages/MessagesPage'),
              },
              {
                path: 'notifications',
                lazy: () => import('@/features/notifications/pages/NotificationsPage'),
              },
              { path: 'time', lazy: () => import('@/features/time/pages/TimesheetPage') },
              { path: 'reports', lazy: () => import('@/features/reports/pages/ReportsPage') },
              { path: 'files', lazy: () => import('@/features/files/pages/FilesPage') },
              { path: 'team', lazy: () => import('@/features/users/pages/TeamPage') },
              {
                path: 'settings',
                element: (
                  <SubNavLayout
                    label="Settings"
                    items={[
                      { to: 'profile', label: 'Profile & security' },
                      { to: 'notifications', label: 'Notifications' },
                    ]}
                  />
                ),
                children: [
                  { index: true, element: <Navigate to="profile" replace /> },
                  { path: 'profile', lazy: () => import('@/features/settings/pages/ProfilePage') },
                  {
                    path: 'notifications',
                    lazy: () => import('@/features/notifications/pages/NotificationSettingsPage'),
                  },
                ],
              },
              {
                path: 'admin',
                element: <RequirePermission any={['user.update', 'role.manage']} />,
                children: [
                  {
                    element: (
                      <SubNavLayout
                        label="Admin"
                        items={[
                          { to: 'users', label: 'Users' },
                          { to: 'roles', label: 'Roles & permissions' },
                          { to: 'system', label: 'System' },
                        ]}
                      />
                    ),
                    children: [
                      { index: true, element: <AdminIndex /> },
                      {
                        path: 'users',
                        element: <RequirePermission any={['user.update']} />,
                        children: [
                          {
                            index: true,
                            lazy: () => import('@/features/users/pages/AdminUsersPage'),
                          },
                        ],
                      },
                      {
                        path: 'roles',
                        element: <RequirePermission any={['role.manage']} />,
                        children: [
                          {
                            index: true,
                            lazy: () => import('@/features/roles/pages/AdminRolesPage'),
                          },
                        ],
                      },
                      {
                        path: 'system',
                        element: <RequirePermission any={['role.manage']} />,
                        children: [
                          {
                            index: true,
                            lazy: () => import('@/features/system/pages/SystemPage'),
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
      { path: '*', lazy: () => import('./pages/NotFoundPage') },
    ],
  },
]);
