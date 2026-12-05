import { createBrowserRouter, Outlet } from 'react-router'
import { FullPageSpinner, GuestOnly, RequireAdmin, RequireMember } from '../features/auth/guards'
import { NotFoundPage } from '../pages/Placeholder'
import { AppShell } from './AppShell'

// Pages load on demand (each route is its own chunk), so the first visit stays small.
const page = <M,>(load: () => Promise<M>, pick: (m: M) => React.ComponentType) => async () => ({
  Component: pick(await load()),
})

// Routes follow docs/DESIGN.md §5.
export const router = createBrowserRouter([
  {
    // Shown while a lazy page loads
    HydrateFallback: FullPageSpinner,
    children: [
      {
        element: (
          <GuestOnly>
            <Outlet />
          </GuestOnly>
        ),
        children: [
          { path: '/login', lazy: page(() => import('../features/auth/LoginPage'), (m) => m.LoginPage) },
          { path: '/signup', lazy: page(() => import('../features/auth/SignupPage'), (m) => m.SignupPage) },
          {
            path: '/forgot-password',
            lazy: page(() => import('../features/auth/ForgotPasswordPage'), (m) => m.ForgotPasswordPage),
          },
        ],
      },
      {
        path: '/reset-password',
        lazy: page(() => import('../features/auth/ResetPasswordPage'), (m) => m.ResetPasswordPage),
      },
      { path: '/pending', lazy: page(() => import('../features/auth/PendingPage'), (m) => m.PendingPage) },
      {
        // Developer check, reachable without signing in
        path: '/setup',
        element: (
          <main className="mx-auto max-w-5xl px-4 py-10">
            <Outlet />
          </main>
        ),
        children: [{ index: true, lazy: page(() => import('../pages/SetupPage'), (m) => m.SetupPage) }],
      },
      {
        element: (
          <RequireMember>
            <AppShell />
          </RequireMember>
        ),
        children: [
          { path: '/', lazy: page(() => import('../pages/HomePage'), (m) => m.HomePage) },
          { path: '/profile', lazy: page(() => import('../features/profile/ProfilePage'), (m) => m.ProfilePage) },
          { path: '/s/:subject', lazy: page(() => import('../features/study/SubjectPage'), (m) => m.SubjectPage) },
          { path: '/s/:subject/practice', lazy: page(() => import('../features/study/PracticePage'), (m) => m.PracticePage) },
          { path: '/s/:subject/mock', lazy: page(() => import('../features/study/MockPage'), (m) => m.MockPage) },
          { path: '/result/:sessionId', lazy: page(() => import('../features/study/ResultPage'), (m) => m.ResultPage) },
          { path: '/history', lazy: page(() => import('../features/study/HistoryPage'), (m) => m.HistoryPage) },
          {
            path: '/admin',
            element: <RequireAdmin />,
            children: [
              {
                lazy: page(() => import('../features/admin/AdminLayout'), (m) => m.AdminLayout),
                children: [
                  { index: true, lazy: page(() => import('../features/admin/AdminHomePage'), (m) => m.AdminHomePage) },
                  { path: 'members', lazy: page(() => import('../features/admin/MembersPage'), (m) => m.MembersPage) },
                  { path: 'subjects', lazy: page(() => import('../features/admin/SubjectsPage'), (m) => m.SubjectsPage) },
                  { path: 'review', lazy: page(() => import('../features/admin/ReviewPage'), (m) => m.ReviewPage) },
                  { path: 'questions/:id', lazy: page(() => import('../features/admin/QuestionEditorPage'), (m) => m.QuestionEditorPage) },
                  { path: 'reports', lazy: page(() => import('../features/admin/ReportsPage'), (m) => m.ReportsPage) },
                ],
              },
            ],
          },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
])
