/**
 * Hàm hỗ trợ hiển thị danh xưng, họ tên và ảnh đại diện người dùng trên giao diện.
 * Không chứa logic nghiệp vụ hay truy vấn dữ liệu.
 */

const FEMALE_NAME_TOKENS = new Set([
  'thị',
  'hoa',
  'lan',
  'hương',
  'hà',
  'trang',
  'linh',
  'ngọc',
  'mai',
  'phương',
  'thủy',
  'thuỷ',
  'ngân',
  'vy',
  'thảo',
  'nhung',
  'yến',
  'oanh',
  'hạnh',
  'hiền',
  'dung',
  'chi',
  'my',
  'ly',
  'nguyệt',
  'tuyết',
  'trinh',
  'diễm',
  'nhi',
  'quyên',
  'quỳnh',
])

function inferTeacherHonorific(fullName) {
  const lower = fullName.toLowerCase().trim()
  const tokens = lower.split(/\s+/)
  const givenName = tokens[tokens.length - 1] || ''
  const firstWord = tokens[0] || ''

  if (tokens.includes('thị') || FEMALE_NAME_TOKENS.has(givenName) || FEMALE_NAME_TOKENS.has(firstWord)) {
    return 'Cô'
  }
  return 'Thầy'
}

export function getUserDisplayInfo({ profile, user, activeRole }) {
  const rawName = (
    profile?.full_name ||
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    ''
  ).trim()

  const explicitHonorific = (
    profile?.honorific ||
    user?.user_metadata?.honorific ||
    ''
  ).trim()

  const isTeacher = activeRole === 'homeroom_teacher'
  const fullName = rawName || (isTeacher ? 'Admin Demo' : user?.email || 'Thành viên')

  let honorific = ''
  if (isTeacher) {
    if (explicitHonorific) {
      honorific = explicitHonorific
    } else if (/^(cô|thầy)\s+/i.test(fullName) || /admin\s*demo/i.test(fullName)) {
      honorific = ''
    } else {
      honorific = inferTeacherHonorific(fullName)
    }
  }

  const greetingName = honorific ? `${honorific} ${fullName}` : fullName

  const avatarUrl =
    profile?.avatar_url ||
    user?.user_metadata?.avatar_url ||
    user?.user_metadata?.picture ||
    ''

  const initials = /admin\s*demo/i.test(fullName)
    ? 'AD'
    : fullName
        .split(/\s+/)
        .slice(-2)
        .map((part) => part[0]?.toUpperCase() || '')
        .join('') || 'AD'

  const roleDisplay = isTeacher ? 'GV Chủ nhiệm' : null

  return {
    honorific,
    fullName,
    greetingName,
    avatarUrl,
    initials,
    roleDisplay,
  }
}
