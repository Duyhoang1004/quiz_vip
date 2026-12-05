import { createBrowserRouter } from 'react-router'
import { HomePage } from '../pages/HomePage'
import { NotFoundPage, Placeholder } from '../pages/Placeholder'
import { SetupPage } from '../pages/SetupPage'
import { AppShell } from './AppShell'

// Routes follow docs/DESIGN.md §5. Placeholders are replaced milestone by milestone.
export const router = createBrowserRouter([
  { path: '/login', element: <Placeholder title="Đăng nhập" milestone="M1" /> },
  { path: '/signup', element: <Placeholder title="Đăng ký" milestone="M1" /> },
  { path: '/forgot-password', element: <Placeholder title="Quên mật khẩu" milestone="M1" /> },
  { path: '/reset-password', element: <Placeholder title="Đặt lại mật khẩu" milestone="M1" /> },
  { path: '/pending', element: <Placeholder title="Chờ duyệt" milestone="M1" /> },
  {
    element: <AppShell />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/setup', element: <SetupPage /> },
      { path: '/s/:subject', element: <Placeholder title="Trang môn" milestone="M3" /> },
      { path: '/s/:subject/practice', element: <Placeholder title="Luyện tập" milestone="M3" /> },
      { path: '/s/:subject/mock', element: <Placeholder title="Thi thử" milestone="M4" /> },
      { path: '/result/:sessionId', element: <Placeholder title="Kết quả" milestone="M4" /> },
      { path: '/history', element: <Placeholder title="Lịch sử" milestone="M4" /> },
      { path: '/profile', element: <Placeholder title="Hồ sơ" milestone="M1" /> },
      { path: '/admin/subjects', element: <Placeholder title="Quản lý môn" milestone="M2" /> },
      { path: '/admin/review', element: <Placeholder title="Duyệt câu" milestone="M5" /> },
      { path: '/admin/questions/:id', element: <Placeholder title="Sửa câu" milestone="M5" /> },
      { path: '/admin/reports', element: <Placeholder title="Báo lỗi" milestone="M5" /> },
      { path: '/admin/members', element: <Placeholder title="Thành viên" milestone="M1" /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
