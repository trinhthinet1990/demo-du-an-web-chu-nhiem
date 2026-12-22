import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Check,
  Edit3,
  Lock,
  PlusCircle,
  Presentation,
  RefreshCw,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '../context/AuthContext'
import { fetchStudentsByRole } from '../services/studentService'
import {
  adjustConductEvent,
  fetchConductEvents,
  fetchConductWeeks,
  fetchWeeklyGroupScores,
  fetchWeeklyStudentScores,
  lockConductWeek,
  reviewConductEvent,
} from '../services/conductService'
import ClassMeetingPresentationModal from '../components/ClassMeetingPresentationModal'
import { buildStudentAliasMap, getStudentDisplayName } from '../utils/privacyHelpers'

const STATUS_BADGE = {
  pending: { label: 'Chờ duyệt', style: 'bg-amber-50 text-amber-800 border-amber-200' },
  approved: { label: 'Đã duyệt', style: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  rejected: { label: 'Từ chối', style: 'bg-rose-50 text-rose-700 border-rose-200' },
  adjusted: { label: 'Đã điều chỉnh', style: 'bg-blue-50 text-blue-700 border-blue-200' },
}

function getRankBadge(score, baseScore = 100) {
  if (score >= baseScore) return { label: 'Tốt', style: 'bg-emerald-50 text-emerald-700' }
  if (score >= baseScore - 10) return { label: 'Khá', style: 'bg-blue-50 text-blue-700' }
  return { label: 'Cần cố gắng', style: 'bg-amber-50 text-amber-800' }
}

export default function ConductReviewPage() {
  const { activeClass, activeRole, privacyMode } = useAuth()
  const [tab, setTab] = useState('pending')
  const [loading, setLoading] = useState(true)

  const [weeks, setWeeks] = useState([])
  const [selectedWeekId, setSelectedWeekId] = useState('')
  const [students, setStudents] = useState([])
  const [events, setEvents] = useState([])
  const [groupScores, setGroupScores] = useState([])
  const [studentScores, setStudentScores] = useState([])

  // Modal trình chiếu Sinh hoạt lớp
  const [presentationOpen, setPresentationOpen] = useState(false)

  // Modal điều chỉnh điểm (bắt buộc nhập lý do, hoạt động cả sau khi chốt tuần)
  const [adjustingEvent, setAdjustingEvent] = useState(null)
  const [adjustPoints, setAdjustPoints] = useState(0)
  const [adjustReason, setAdjustReason] = useState('')
  const [savingAdjust, setSavingAdjust] = useState(false)
  const [busyId, setBusyId] = useState('')

  const loadWeeksAndStudents = useCallback(async () => {
    if (!activeClass?.id) return
    try {
      const [wData, sData] = await Promise.all([
        fetchConductWeeks(activeClass.id),
        fetchStudentsByRole(activeClass.id, activeRole),
      ])
      setWeeks(wData)
      setStudents(sData)
      if (wData.length > 0) {
        setSelectedWeekId((prev) => prev || wData[0].id)
      }
    } catch (err) {
      toast.error(err.message)
    }
  }, [activeClass?.id, activeRole])

  const loadWeekDetails = useCallback(async () => {
    if (!activeClass?.id || !selectedWeekId) {
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const [evData, gScores, sScores] = await Promise.all([
        fetchConductEvents(activeClass.id, selectedWeekId),
        fetchWeeklyGroupScores(activeClass.id, selectedWeekId),
        fetchWeeklyStudentScores(activeClass.id, selectedWeekId),
      ])
      setEvents(evData)
      setGroupScores(gScores)
      setStudentScores(sScores)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setLoading(false)
    }
  }, [activeClass?.id, selectedWeekId])

  useEffect(() => {
    loadWeeksAndStudents()
  }, [loadWeeksAndStudents])

  useEffect(() => {
    loadWeekDetails()
  }, [loadWeekDetails])

  const selectedWeek = weeks.find((w) => w.id === selectedWeekId) || null
  const pendingEvents = useMemo(() => events.filter((e) => e.status === 'pending'), [events])

  const aliasMap = useMemo(() => buildStudentAliasMap(students), [students])

  const studentMap = useMemo(() => {
    const m = {}
    for (const s of students) m[s.id] = s
    return m
  }, [students])

  async function handleReview(ev, status) {
    let reason = ''
    if (status === 'rejected') {
      reason = window.prompt('Nhập lý do từ chối bản ghi này (tùy chọn):', '') ?? ''
    }
    setBusyId(ev.id)
    try {
      await reviewConductEvent(ev.id, status, reason)
      toast.success(status === 'approved' ? 'Đã duyệt sự kiện và cập nhật điểm.' : 'Đã từ chối sự kiện.')
      await loadWeekDetails()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusyId('')
    }
  }

  async function handleLockCurrentWeek() {
    if (!selectedWeek) return
    if (pendingEvents.length > 0) {
      toast.error(`Còn ${pendingEvents.length} sự kiện chờ duyệt. Hãy duyệt hoặc từ chối hết trước khi chốt tuần.`)
      setTab('pending')
      return
    }
    const ok = window.confirm(
      `Xác nhận CHỐT KHÓA Tuần ${selectedWeek.week_number}?\nSau khi chốt, Ban cán sự không thể thêm hay sửa sự kiện của tuần này.`
    )
    if (!ok) return

    try {
      await lockConductWeek(selectedWeek.id)
      toast.success(`Đã chốt khóa Tuần ${selectedWeek.week_number}.`)
      await loadWeeksAndStudents()
      await loadWeekDetails()
    } catch (err) {
      toast.error(err.message)
    }
  }

  function openAdjustModal(ev) {
    setAdjustingEvent(ev)
    setAdjustPoints(ev.points_snapshot)
    setAdjustReason(ev.review_note || '')
  }

  async function handleSaveAdjust(e) {
    e.preventDefault()
    if (!adjustReason.trim()) {
      toast.error('Bắt buộc phải nhập lý do điều chỉnh để lưu Nhật ký kiểm toán.')
      return
    }
    setSavingAdjust(true)
    try {
      await adjustConductEvent(adjustingEvent.id, Number(adjustPoints), adjustReason)
      toast.success('Đã điều chỉnh điểm và ghi nhận vào Nhật ký kiểm toán.')
      setAdjustingEvent(null)
      await loadWeekDetails()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSavingAdjust(false)
    }
  }

  return (
    <div className="space-y-5">
      {/* Tiêu đề & cụm nút chức năng nhanh */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Kiểm duyệt & Thi đua tuần
          </h1>
          <p className="text-sm text-slate-500">
            Lớp {activeClass?.name} • Điểm nền tuần: {activeClass?.base_weekly_score || 100} điểm
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Link
            to="/conduct/record"
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Ghi nhận nhanh</span>
          </Link>
          <Link
            to="/conduct/settings"
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Tiêu chí & Tuần</span>
          </Link>
          <button
            type="button"
            disabled={!selectedWeek}
            onClick={() => setPresentationOpen(true)}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Presentation className="w-4 h-4" />
            <span>Trình chiếu SHL</span>
          </button>
        </div>
      </div>

      {/* Thanh chọn tuần & chốt khóa */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5 flex-wrap">
          <select
            value={selectedWeekId}
            onChange={(e) => setSelectedWeekId(e.target.value)}
            className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold"
          >
            {weeks.map((w) => (
              <option key={w.id} value={w.id}>
                Tuần {w.week_number} ({w.start_date} → {w.end_date})
              </option>
            ))}
          </select>

          {selectedWeek && (
            <span
              className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                selectedWeek.status === 'open'
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-slate-200 text-slate-700'
              }`}
            >
              {selectedWeek.status === 'open' ? 'Đang mở' : 'Đã chốt khóa'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadWeekDetails}
            disabled={loading}
            className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Tải lại</span>
          </button>

          {selectedWeek?.status === 'open' && (
            <button
              type="button"
              onClick={handleLockCurrentWeek}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Chốt tuần {selectedWeek.week_number}</span>
            </button>
          )}
        </div>
      </div>

      {/* 3 Tab quản lý */}
      <div className="flex gap-1.5 bg-slate-200/70 p-1 rounded-xl w-full sm:w-fit">
        <button
          type="button"
          onClick={() => setTab('pending')}
          className={`flex-1 sm:flex-initial min-h-[40px] px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium ${
            tab === 'pending' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
          }`}
        >
          Chờ duyệt ({pendingEvents.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('summary')}
          className={`flex-1 sm:flex-initial min-h-[40px] px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium ${
            tab === 'summary' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
          }`}
        >
          Tổng hợp tuần
        </button>
        <button
          type="button"
          onClick={() => setTab('all')}
          className={`flex-1 sm:flex-initial min-h-[40px] px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium ${
            tab === 'all' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
          }`}
        >
          Tất cả ({events.length})
        </button>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Đang tổng hợp dữ liệu thi đua...
        </div>
      ) : tab === 'pending' ? (
        <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
          {pendingEvents.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Không còn sự kiện nào chờ duyệt trong tuần này.
            </div>
          ) : (
            pendingEvents.map((ev) => {
              const st = studentMap[ev.student_id]
              const isBusy = busyId === ev.id
              return (
                <div key={ev.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`text-xs font-bold px-2 py-0.5 rounded-md ${
                          ev.points_snapshot > 0
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {ev.points_snapshot > 0 ? `+${ev.points_snapshot}đ` : `${ev.points_snapshot}đ`}
                      </span>
                      <span className="font-semibold text-sm text-slate-900">
                        {st
                          ? `${st.student_code} – ${getStudentDisplayName(st, aliasMap, privacyMode)} (${st.group_name})`
                          : 'Học sinh'}
                      </span>
                    </div>
                    <div className="text-sm text-slate-700">
                      {ev.conduct_criteria?.name || 'Tiêu chí'}
                    </div>
                    <div className="text-xs text-slate-500">
                      Ngày {ev.event_date} • Người ghi:{' '}
                      {privacyMode ? 'Ban cán sự' : ev.creator?.full_name || 'Ban cán sự'}
                      {ev.note ? ` • Ghi chú: ${ev.note}` : ''}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleReview(ev, 'approved')}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Duyệt</span>
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleReview(ev, 'rejected')}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 disabled:opacity-50 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Từ chối</span>
                    </button>
                  </div>
                </div>
              )
            })
          )}
        </div>
      ) : tab === 'summary' ? (
        <div className="space-y-5">
          {/* Bảng điểm các Tổ */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {groupScores.map((g, idx) => (
              <div key={g.group_id} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">{g.group_name}</span>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">
                    Hạng {idx + 1}
                  </span>
                </div>
                <div className="text-2xl font-extrabold text-slate-900">
                  {Number(g.average_score).toFixed(2)} <span className="text-xs font-normal text-slate-500">đ TB</span>
                </div>
                <div className="text-xs text-slate-500 flex items-center justify-between pt-1">
                  <span className="text-emerald-700 font-medium">+{g.total_bonus}đ</span>
                  <span className="text-rose-600 font-medium">{g.total_penalty}đ</span>
                  <span>{g.student_count} HS</span>
                </div>
              </div>
            ))}
          </div>

          {/* Bảng điểm từng học sinh (chỉ GVCN xem đầy đủ) */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 font-semibold text-sm text-slate-800">
              Tổng hợp điểm cá nhân (Chỉ tính sự kiện đã duyệt / điều chỉnh)
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-3 px-4">Mã HS</th>
                    <th className="py-3 px-4">Họ và tên</th>
                    <th className="py-3 px-4">Tổ</th>
                    <th className="py-3 px-4 text-right">Cộng</th>
                    <th className="py-3 px-4 text-right">Trừ</th>
                    <th className="py-3 px-4 text-right">Tổng điểm</th>
                    <th className="py-3 px-4 text-center">Xếp loại</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {studentScores.map((s) => {
                    const rank = getRankBadge(Number(s.total_score), Number(s.base_score))
                    return (
                      <tr key={s.student_id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4 font-mono text-xs text-slate-600">{s.student_code}</td>
                        <td className="py-2.5 px-4 font-medium text-slate-900">
                          {getStudentDisplayName(s, aliasMap, privacyMode)}
                        </td>
                        <td className="py-2.5 px-4 text-slate-600">{s.group_name}</td>
                        <td className="py-2.5 px-4 text-right text-emerald-700 font-medium">
                          {Number(s.bonus_points) > 0 ? `+${s.bonus_points}` : '0'}
                        </td>
                        <td className="py-2.5 px-4 text-right text-rose-600 font-medium">
                          {Number(s.penalty_points) < 0 ? s.penalty_points : '0'}
                        </td>
                        <td className="py-2.5 px-4 text-right font-bold text-slate-900">
                          {s.total_score}
                        </td>
                        <td className="py-2.5 px-4 text-center">
                          <span className={`text-xs font-medium px-2.5 py-0.5 rounded-full ${rank.style}`}>
                            {rank.label}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        /* TAB TẤT CẢ SỰ KIỆN TRONG TUẦN + ĐIỀU CHỈNH SAU CHỐT */
        <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
          {events.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Chưa có sự kiện nào trong tuần này.
            </div>
          ) : (
            events.map((ev) => {
              const st = studentMap[ev.student_id]
              const badge = STATUS_BADGE[ev.status] || STATUS_BADGE.pending
              return (
                <div key={ev.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`text-xs font-bold px-2 py-0.5 rounded-md ${
                          ev.points_snapshot > 0
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {ev.points_snapshot > 0 ? `+${ev.points_snapshot}đ` : `${ev.points_snapshot}đ`}
                      </span>
                      <span className="font-semibold text-sm text-slate-900">
                        {st
                          ? `${getStudentDisplayName(st, aliasMap, privacyMode)} (${st.group_name})`
                          : 'Học sinh'}
                      </span>
                      <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${badge.style}`}>
                        {badge.label}
                      </span>
                    </div>
                    <div className="text-sm text-slate-700">
                      {ev.conduct_criteria?.name || 'Tiêu chí'}
                    </div>
                    <div className="text-xs text-slate-500">
                      Ngày {ev.event_date} • Người ghi:{' '}
                      {privacyMode ? 'Ban cán sự / GVCN' : ev.creator?.full_name || '—'}
                      {ev.note ? ` • Ghi chú: ${ev.note}` : ''}
                      {ev.review_note ? ` • Lý do duyệt/điều chỉnh: ${ev.review_note}` : ''}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openAdjustModal(ev)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 shrink-0"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Điều chỉnh điểm</span>
                  </button>
                </div>
              )
            })
          )}
        </div>
      )}

      {/* Modal điều chỉnh điểm có truy vết Audit Log */}
      {adjustingEvent && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleSaveAdjust}
            className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-5 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">
                Điều chỉnh điểm sự kiện
              </h3>
              <button
                type="button"
                onClick={() => setAdjustingEvent(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 text-xs text-slate-700 space-y-1">
              <div>
                <strong>Học sinh:</strong>{' '}
                {getStudentDisplayName(studentMap[adjustingEvent.student_id], aliasMap, privacyMode)}
              </div>
              <div>
                <strong>Nội dung:</strong> {adjustingEvent.conduct_criteria?.name}
              </div>
              <div>
                <strong>Điểm hiện tại:</strong> {adjustingEvent.points_snapshot}đ
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Số điểm mới (nhập số âm cho điểm trừ, 0 nếu miễn trừ)
              </label>
              <input
                type="number"
                value={adjustPoints}
                onChange={(e) => setAdjustPoints(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Lý do điều chỉnh <span className="text-red-500">*</span>
              </label>
              <textarea
                rows={3}
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
                placeholder="VD: Phụ huynh đã xin phép hợp lệ / Ban cán sự ghi nhầm..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                required
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAdjustingEvent(null)}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={savingAdjust}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
              >
                {savingAdjust ? 'Đang lưu...' : 'Xác nhận điều chỉnh'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal trình chiếu tiết Sinh hoạt lớp */}
      <ClassMeetingPresentationModal
        isOpen={presentationOpen}
        onClose={() => setPresentationOpen(false)}
        classNameLabel={activeClass?.name}
        week={selectedWeek}
        groupScores={groupScores}
        studentScores={studentScores}
        events={events}
        privacyMode={privacyMode}
        aliasMap={aliasMap}
      />
    </div>
  )
}
