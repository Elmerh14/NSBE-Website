import { createBrowserRouter } from 'react-router';

import { ChangePasswordPage } from './features/auth/ChangePasswordPage';
import { LoginPage } from './features/auth/LoginPage';
import { RequireAuth } from './features/auth/RequireAuth';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { AdminLayout } from './features/layout/AdminLayout';
import { MediaPage } from './features/media/MediaPage';
import { MediaPickerDemoPage } from './features/media/MediaPickerDemoPage';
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
          { path: '/media', Component: MediaPage },
          { path: '/settings', Component: SettingsPage },
          { path: '/users', Component: UsersPage },
          // Temporary, local dev only: somewhere to try the picker until the hero editor uses it.
          ...(import.meta.env.DEV
            ? [{ path: '/dev/media-picker', Component: MediaPickerDemoPage }]
            : []),
        ],
      },
    ],
  },
]);
