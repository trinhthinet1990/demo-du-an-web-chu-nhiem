import { CONDUCT_EVENT_STATUS } from '../config/constants'

/**
 * Định dạng ngày theo chuẩn Việt Nam (dd/mm/yyyy).
 */
export function formatDateVN(dateInput) {
  if (!dateInput) return ''
  const date = new Date(dateInput)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date)
}

/**
 * Định dạng ngày giờ theo chuẩn Việt Nam.
 */
export function formatDateTimeVN(dateInput) {
  if (!dateInput) return ''
  const date = new Date(dateInput)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

/**
 * Tính điểm thi đua tuần từ điểm gốc và danh sách sự kiện đã duyệt/điều chỉnh.
 */
export function calculateWeeklyScore(baseWeeklyScore = 100, events = []) {
  const delta = events.reduce((sum, event) => {
    const isCounted =
      event.status === CONDUCT_EVENT_STATUS.APPROVED ||
      event.status === CONDUCT_EVENT_STATUS.ADJUSTED
    return isCounted ? sum + Number(event.points_snapshot || 0) : sum
  }, 0)

  return Number(baseWeeklyScore) + delta
}

/**
 * Tạo chuỗi CSV kèm UTF-8 BOM (\uFEFF) để mở đúng tiếng Việt trên Excel.
 */
export function buildCsvWithBom(headers, rows) {
  const escapeCell = (value) => {
    const str = value == null ? '' : String(value)
    if (/[",\n\r]/.test(str)) {
      return `"${str.replaceAll('"', '""')}"`
    }
    return str
  }

  const lines = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ]

  return `\uFEFF${lines.join('\r\n')}`
}
