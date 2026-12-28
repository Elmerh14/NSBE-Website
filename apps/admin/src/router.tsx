import { createBrowserRouter } from 'react-router';

import { ChangePasswordPage } from './features/auth/ChangePasswordPage';
import { LoginPage } from './features/auth/LoginPage';
import { RequireAuth } from './features/auth/RequireAuth';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { HeroPage } from './features/hero/HeroPage';
import { AdminLayout } from './features/layout/AdminLayout';
import { MediaPage } from './features/media/MediaPage';
import { SettingsPage } from './features/settings/SettingsPage';
import { UsersPage } from './features/users/UsersPage';

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  { path: '/change-password', element: <ChangePasswordPage /> },
  {
    Component: RequireAuth,
    children: [
      {
        Component: AdminLayout,
        children: [
          { path: '/', Component: DashboardPage },
          { path: '/hero', Component: HeroPage },
          { path: '/media', Component: MediaPage },
          { path: '/settings', Component: SettingsPage },
          { path: '/users', Component: UsersPage },
        ],
      },
    ],
  },
]);
