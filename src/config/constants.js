/**
 * Các hằng số nghiệp vụ và nhãn hiển thị tiếng Việt
 * Đồng bộ với đặc tả tại docs/PROJECT_SPEC.md và docs/DATABASE_RLS.md
 */

export const ROLES = {
  HOMEROOM_TEACHER: 'homeroom_teacher',
  CLASS_OFFICER: 'class_officer',
  GROUP_LEADER: 'group_leader',
  STUDENT: 'student',
  PARENT: 'parent',
}

export const ROLE_LABELS = {
  [ROLES.HOMEROOM_TEACHER]: 'Giáo viên chủ nhiệm',
  [ROLES.CLASS_OFFICER]: 'Ban cán sự lớp',
  [ROLES.GROUP_LEADER]: 'Tổ trưởng',
  [ROLES.STUDENT]: 'Học sinh',
  [ROLES.PARENT]: 'Phụ huynh',
}

export const CRITERION_TYPES = {
  BONUS: 'bonus',
  PENALTY: 'penalty',
}

export const CRITERION_SCOPES = {
  STUDENT: 'student',
  GROUP: 'group',
}

export const CRITERION_CATEGORIES = [
  'Chuyên cần',
  'Nề nếp',
  'Học tập',
  'Hoạt động',
]

export const WEEK_STATUS = {
  OPEN: 'open',
  LOCKED: 'locked',
}

export const CONDUCT_EVENT_STATUS = {
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  ADJUSTED: 'adjusted',
}

export const CONDUCT_EVENT_STATUS_LABELS = {
  [CONDUCT_EVENT_STATUS.PENDING]: 'Chờ duyệt',
  [CONDUCT_EVENT_STATUS.APPROVED]: 'Đã duyệt',
  [CONDUCT_EVENT_STATUS.REJECTED]: 'Từ chối',
  [CONDUCT_EVENT_STATUS.ADJUSTED]: 'Đã điều chỉnh',
}

export const ANNOUNCEMENT_CATEGORIES = [
  'Kế hoạch tuần',
  'Lịch thi',
  'Họp phụ huynh',
  'Hoạt động',
  'Khác',
]

export const ANNOUNCEMENT_STATUS = {
  ACTIVE: 'active',
  CLOSED: 'closed',
}

export const ROUTES = {
  LOGIN: '/login',
  JOIN: '/join',
  DASHBOARD: '/dashboard',
  STUDENTS: '/students',
  CONDUCT_SETTINGS: '/conduct/settings',
  CONDUCT_RECORD: '/conduct/record',
  CONDUCT_REVIEW: '/conduct/review',
  ANNOUNCEMENTS: '/announcements',
  MY_PROGRESS: '/my-progress',
  SETTINGS_CLASS: '/settings/class',
}
