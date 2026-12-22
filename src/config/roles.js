export const ROLE_LABELS = {
  homeroom_teacher: 'Giáo viên chủ nhiệm',
  class_officer: 'Ban cán sự lớp',
  group_leader: 'Tổ trưởng',
  student: 'Học sinh',
  parent: 'Phụ huynh',
}

export const ROLE_BADGE_STYLES = {
  homeroom_teacher: 'bg-blue-100 text-blue-800 border-blue-200',
  class_officer: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  group_leader: 'bg-teal-100 text-teal-800 border-teal-200',
  student: 'bg-amber-100 text-amber-800 border-amber-200',
  parent: 'bg-purple-100 text-purple-800 border-purple-200',
}

export const INVITABLE_ROLES = [
  { value: 'class_officer', label: 'Ban cán sự lớp (Lớp trưởng / Lớp phó)' },
  { value: 'group_leader', label: 'Tổ trưởng (phụ trách 1 tổ)' },
  { value: 'student', label: 'Học sinh' },
  { value: 'parent', label: 'Phụ huynh / Người giám hộ' },
]

// Danh sách menu tối đa 4–5 mục gọn gàng cho thanh đáy Mobile và thanh bên Desktop
export function getNavItemsForRole(role) {
  switch (role) {
    case 'homeroom_teacher':
      return [
        { path: '/dashboard', label: 'Tổng quan', icon: 'LayoutDashboard' },
        { path: '/students', label: 'Hồ sơ', icon: 'Users' },
        { path: '/conduct/review', label: 'Thi đua', icon: 'ClipboardCheck' },
        { path: '/announcements', label: 'Bảng tin', icon: 'Megaphone' },
        { path: '/settings/class', label: 'Quản lý lớp', icon: 'Settings' },
      ]
    case 'class_officer':
    case 'group_leader':
      return [
        { path: '/dashboard', label: 'Trang chủ', icon: 'LayoutDashboard' },
        { path: '/conduct/record', label: 'Ghi nhận', icon: 'PlusCircle' },
        { path: '/students', label: 'Danh sách', icon: 'Users' },
        { path: '/announcements', label: 'Bảng tin', icon: 'Megaphone' },
      ]
    case 'student':
    case 'parent':
    default:
      return [
        { path: '/announcements', label: 'Bảng tin', icon: 'Megaphone' },
        { path: '/my-progress', label: role === 'parent' ? 'Của con' : 'Tiến bộ', icon: 'Award' },
        { path: '/dashboard', label: 'Tổng quan', icon: 'LayoutDashboard' },
      ]
  }
}
