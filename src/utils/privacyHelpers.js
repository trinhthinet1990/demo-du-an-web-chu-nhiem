/**
 * Bộ hàm hỗ trợ Chế độ ẩn tên học sinh (Privacy Mode) chỉ dành cho giao diện GVCN.
 * Chỉ biến đổi chuỗi hiển thị trên UI, tuyệt đối không làm thay đổi dữ liệu gốc trên Supabase.
 */

export function buildStudentAliasMap(students = []) {
  const sorted = [...students].sort((a, b) =>
    String(a.student_code || '').localeCompare(String(b.student_code || ''), 'vi')
  )

  const byId = {}
  const byCode = {}

  sorted.forEach((student, index) => {
    const alias = `HS-${String(index + 1).padStart(2, '0')}`
    const id = student.id || student.student_id
    if (id) byId[id] = alias
    if (student.student_code) byCode[student.student_code] = alias
  })

  return { byId, byCode }
}

export function getStudentDisplayName(student, aliasMap, isPrivacyMode) {
  if (!student) return 'Học sinh'
  if (!isPrivacyMode) return student.full_name || 'Học sinh'

  const id = student.id || student.student_id
  return (
    (id && aliasMap?.byId?.[id]) ||
    (student.student_code && aliasMap?.byCode?.[student.student_code]) ||
    'HS-00'
  )
}

export function maskPhone(phone, isPrivacyMode) {
  if (!phone) return ''
  if (!isPrivacyMode) return phone

  const clean = String(phone).trim()
  if (clean.length <= 5) {
    return `${clean.slice(0, 2)}${'*'.repeat(Math.max(1, clean.length - 2))}`
  }
  return `${clean.slice(0, 3)}${'*'.repeat(clean.length - 6)}${clean.slice(-3)}`
}

export function maskEmail(email, isPrivacyMode) {
  if (!email) return ''
  if (!isPrivacyMode) return email

  const [local = '', domain = ''] = String(email).trim().split('@')
  if (!domain) return '***'

  const maskedLocal =
    local.length <= 2
      ? `${local[0] || '*'}***`
      : `${local.slice(0, 2)}***`

  const domainParts = domain.split('.')
  const firstDomain = domainParts[0] || ''
  const maskedDomain =
    domainParts.length > 1
      ? `${firstDomain[0] || '*'}***.${domainParts.slice(1).join('.')}`
      : `${firstDomain[0] || '*'}***`

  return `${maskedLocal}@${maskedDomain}`
}
