export function formatDateTimeVN(isoStr) {
  if (!isoStr) return '—'
  const d = new Date(isoStr)
  if (Number.isNaN(d.getTime())) return isoStr
  return d.toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

export function formatDateVN(dateStr) {
  if (!dateStr) return '—'
  const clean = String(dateStr).slice(0, 10)
  const [y, m, d] = clean.split('-')
  return y && m && d ? `${d}/${m}/${y}` : dateStr
}

function escapeCsvCell(value) {
  if (value === null || value === undefined) return ''
  const str = String(value)
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export function downloadCsvFile(filename, headers, rows) {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ]
  const csvContent = '\uFEFF' + lines.join('\r\n')
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  triggerBrowserDownload(blob, filename)
}

export function downloadJsonFile(filename, dataObject) {
  const jsonContent = JSON.stringify(dataObject, null, 2)
  const blob = new Blob([jsonContent], { type: 'application/json;charset=utf-8;' })
  triggerBrowserDownload(blob, filename)
}

function triggerBrowserDownload(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
