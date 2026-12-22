import { useMemo, useState } from 'react'
import { ArrowLeftRight, Check, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import { getStudentDisplayName } from '../utils/privacyHelpers'

export default function ClassroomSeatMap({
  students,
  isTeacher,
  onAssignSeat,
  privacyMode = false,
  aliasMap = null,
}) {
  const activeStudents = useMemo(
    () => students.filter((s) => s.status === 'active'),
    [students]
  )

  const [selectedCell, setSelectedCell] = useState(null) // { row, col, occupants }
  const [chosenStudentId, setChosenStudentId] = useState('')
  const [saving, setSaving] = useState(false)

  // Tự mở rộng kích thước lưới nếu có học sinh ngồi ngoài khung mặc định 5 hàng x 8 cột
  const maxRow = useMemo(
    () => Math.max(5, ...activeStudents.map((s) => s.seat_row || 0)),
    [activeStudents]
  )
  const maxCol = useMemo(
    () => Math.max(8, ...activeStudents.map((s) => s.seat_col || 0)),
    [activeStudents]
  )

  // Gom học sinh theo tọa độ "row-col"
  const seatMap = useMemo(() => {
    const map = {}
    for (const s of activeStudents) {
      if (s.seat_row && s.seat_col) {
        const key = `${s.seat_row}-${s.seat_col}`
        if (!map[key]) map[key] = []
        map[key].push(s)
      }
    }
    return map
  }, [activeStudents])

  const unseatedStudents = useMemo(
    () => activeStudents.filter((s) => !s.seat_row || !s.seat_col),
    [activeStudents]
  )

  function openCellEditor(row, col) {
    if (!isTeacher) return
    const occupants = seatMap[`${row}-${col}`] || []
    setSelectedCell({ row, col, occupants })
    setChosenStudentId(occupants[0]?.id || '')
  }

  async function handleAssign() {
    if (!selectedCell || !chosenStudentId) {
      toast.error('Vui lòng chọn học sinh muốn xếp vào vị trí này.')
      return
    }
    setSaving(true)
    try {
      const targetStudent = activeStudents.find((s) => s.id === chosenStudentId)
      const currentOccupant = selectedCell.occupants[0] || null

      // Nếu chọn đúng người đang ngồi sẵn thì đóng luôn
      if (currentOccupant && currentOccupant.id === chosenStudentId) {
        setSelectedCell(null)
        return
      }

      await onAssignSeat({
        student: targetStudent,
        targetRow: selectedCell.row,
        targetCol: selectedCell.col,
        previousOccupant: currentOccupant,
      })

      setSelectedCell(null)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function handleClearSeat(studentToClear) {
    setSaving(true)
    try {
      await onAssignSeat({
        student: studentToClear,
        targetRow: null,
        targetCol: null,
        previousOccupant: null,
      })
      setSelectedCell(null)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSaving(false)
    }
  }

  function formatShortName(fullName) {
    const parts = (fullName || '').trim().split(/\s+/)
    if (parts.length <= 2) return fullName
    return `${parts[parts.length - 2]} ${parts[parts.length - 1]}`
  }

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 md:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h2 className="font-semibold text-slate-900 text-sm md:text-base">
              Sơ đồ chỗ ngồi lớp học
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isTeacher
                ? 'Bấm vào bất kỳ ô chỗ ngồi nào để xếp chỗ hoặc hoán đổi vị trí học sinh.'
                : 'Sơ đồ hiển thị vị trí chỗ ngồi trong phạm vi bạn được phép xem.'}
            </p>
          </div>
          <span className="text-xs text-slate-500">
            Vuốt ngang trên điện thoại để xem đủ 4 dãy bàn
          </span>
        </div>

        {/* Khung cuộn ngang cho màn hình nhỏ */}
        <div className="overflow-x-auto pb-2">
          <div className="min-w-[760px] space-y-4">
            {/* Bảng đen & Bàn giáo viên */}
            <div className="flex items-center justify-between gap-4 px-2">
              <div className="w-40 py-2 rounded-xl bg-amber-50 border border-amber-200 text-center text-xs font-semibold text-amber-900">
                Bàn Giáo viên
              </div>
              <div className="flex-1 py-2.5 rounded-xl bg-emerald-800 text-white text-center text-xs font-semibold tracking-wider uppercase shadow-xs">
                Bảng đen (Phía trên lớp)
              </div>
              <div className="w-24 text-center text-[11px] text-slate-400">
                Cửa ra vào
              </div>
            </div>

            {/* Tiêu đề dãy tổ */}
            <div className="grid grid-cols-[52px_1fr] gap-2 items-center">
              <div />
              <div
                className="grid gap-1.5"
                style={{ gridTemplateColumns: `repeat(${maxCol}, minmax(0, 1fr))` }}
              >
                {Array.from({ length: maxCol }, (_, idx) => {
                  const col = idx + 1
                  const hasAisle = col % 2 === 0 && col < maxCol
                  return (
                    <div
                      key={col}
                      className={`text-center text-[11px] font-medium text-slate-400 ${
                        hasAisle ? 'mr-2.5' : ''
                      }`}
                    >
                      Cột {col}
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Lưới bàn học */}
            <div className="space-y-2">
              {Array.from({ length: maxRow }, (_, rIdx) => {
                const row = rIdx + 1
                return (
                  <div key={row} className="grid grid-cols-[52px_1fr] gap-2 items-center">
                    <div className="text-xs font-semibold text-slate-500 text-center">
                      Bàn {row}
                    </div>
                    <div
                      className="grid gap-1.5"
                      style={{ gridTemplateColumns: `repeat(${maxCol}, minmax(0, 1fr))` }}
                    >
                      {Array.from({ length: maxCol }, (_, cIdx) => {
                        const col = cIdx + 1
                        const occupants = seatMap[`${row}-${col}`] || []
                        const hasAisle = col % 2 === 0 && col < maxCol
                        const isDuplicate = occupants.length > 1
                        const occupant = occupants[0]

                        return (
                          <button
                            key={col}
                            type="button"
                            onClick={() => openCellEditor(row, col)}
                            disabled={!isTeacher}
                            title={
                              occupant
                                ? `${getStudentDisplayName(occupant, aliasMap, privacyMode)} (${occupant.student_code})`
                                : `Chỗ trống (Bàn ${row} - Cột ${col})`
                            }
                            className={`min-h-[60px] p-1.5 rounded-xl border text-left transition-all flex flex-col justify-between ${
                              hasAisle ? 'mr-2.5' : ''
                            } ${
                              isDuplicate
                                ? 'bg-red-50 border-red-300 text-red-900'
                                : occupant
                                ? 'bg-blue-50/70 border-blue-200 text-slate-800'
                                : 'bg-slate-50 border-dashed border-slate-200 text-slate-400'
                            } ${
                              isTeacher
                                ? 'hover:border-blue-500 hover:shadow-xs cursor-pointer'
                                : 'cursor-default'
                            }`}
                          >
                            {occupant ? (
                              <>
                                <div className="text-[11px] font-semibold leading-tight line-clamp-2">
                                  {privacyMode
                                    ? getStudentDisplayName(occupant, aliasMap, true)
                                    : formatShortName(occupant.full_name)}
                                </div>
                                <div className="flex items-center justify-between gap-1 text-[10px] text-slate-500">
                                  <span className="truncate">{occupant.group_name}</span>
                                  {isDuplicate && (
                                    <span className="text-red-600 font-bold">+{occupants.length - 1}</span>
                                  )}
                                </div>
                              </>
                            ) : (
                              <div className="m-auto text-[10px]">Trống</div>
                            )}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Danh sách học sinh chưa được xếp chỗ */}
      {unseatedStudents.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-2">
          <div className="text-xs font-semibold text-amber-900">
            Học sinh chưa xếp vị trí trên sơ đồ ({unseatedStudents.length}):
          </div>
          <div className="flex flex-wrap gap-1.5">
            {unseatedStudents.map((s) => (
              <span
                key={s.id}
                className="text-xs bg-white border border-amber-200 text-amber-900 px-2.5 py-1 rounded-lg"
              >
                {s.student_code} – {getStudentDisplayName(s, aliasMap, privacyMode)}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Hộp thoại xếp / đổi chỗ ngồi nhanh cho GVCN */}
      {selectedCell && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900 text-base">
                Xếp chỗ: Bàn {selectedCell.row} – Cột {selectedCell.col}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedCell(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {selectedCell.occupants.length > 0 && (
              <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 space-y-1.5">
                <div className="font-semibold">Đang ngồi tại vị trí này:</div>
                {selectedCell.occupants.map((occ) => (
                  <div key={occ.id} className="flex items-center justify-between gap-2">
                    <span>
                      {occ.student_code} – <strong>{getStudentDisplayName(occ, aliasMap, privacyMode)}</strong> ({occ.group_name})
                    </span>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleClearSeat(occ)}
                      className="inline-flex items-center gap-1 text-red-600 hover:underline font-medium"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Bỏ chỗ</span>
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Chọn học sinh xếp vào Bàn {selectedCell.row} – Cột {selectedCell.col}
              </label>
              <select
                value={chosenStudentId}
                onChange={(e) => setChosenStudentId(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              >
                <option value="">-- Chọn học sinh --</option>
                {activeStudents.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.student_code} – {getStudentDisplayName(s, aliasMap, privacyMode)} ({s.group_name}
                    {s.seat_row ? `, đang ở B${s.seat_row}-C${s.seat_col}` : ', chưa xếp chỗ'})
                  </option>
                ))}
              </select>
              {selectedCell.occupants.length > 0 && (
                <p className="text-[11px] text-slate-500 mt-1.5 flex items-center gap-1">
                  <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Nếu chọn học sinh đang ngồi chỗ khác, hệ thống sẽ tự động hoán đổi chỗ giữa hai bạn.
                  </span>
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setSelectedCell(null)}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700"
              >
                Đóng
              </button>
              <button
                type="button"
                disabled={saving || !chosenStudentId}
                onClick={handleAssign}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>{saving ? 'Đang lưu...' : 'Lưu vị trí'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
