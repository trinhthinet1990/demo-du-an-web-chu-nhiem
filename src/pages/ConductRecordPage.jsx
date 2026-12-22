import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Clock, PlusCircle, Search, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '../context/AuthContext'
import { fetchStudentsByRole, fetchStudyGroups } from '../services/studentService'
import {
  createConductEvent,
  deletePendingConductEvent,
  fetchConductEvents,
  fetchConductWeeks,
  fetchCriteria,
} from '../services/conductService'
import { buildStudentAliasMap, getStudentDisplayName } from '../utils/privacyHelpers'

const STATUS_BADGE = {
  pending: { label: 'Chờ GVCN duyệt', style: 'bg-amber-50 text-amber-800 border-amber-200' },
  approved: { label: 'Đã duyệt', style: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  rejected: { label: 'Từ chối', style: 'bg-rose-50 text-rose-700 border-rose-200' },
  adjusted: { label: 'GVCN điều chỉnh', style: 'bg-blue-50 text-blue-700 border-blue-200' },
}

export default function ConductRecordPage() {
  const { user, activeClass, activeRole, privacyMode } = useAuth()
  const isTeacher = activeRole === 'homeroom_teacher'

  const [tab, setTab] = useState('form')
  const [loading, setLoading] = useState(true)
  const [weeks, setWeeks] = useState([])
  const [selectedWeekId, setSelectedWeekId] = useState('')
  const [groups, setGroups] = useState([])
  const [students, setStudents] = useState([])
  const [criteria, setCriteria] = useState([])
  const [events, setEvents] = useState([])

  // Form ghi nhận nhanh
  const [studentSearch, setStudentSearch] = useState('')
  const [groupFilter, setGroupFilter] = useState('all')
  const [selectedStudentId, setSelectedStudentId] = useState('')
  const [criterionTab, setCriterionTab] = useState('bonus')
  const [selectedCriterionId, setSelectedCriterionId] = useState('')
  const [eventDate, setEventDate] = useState(new Date().toISOString().slice(0, 10))
  const [note, setNote] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const loadBaseData = useCallback(async () => {
    if (!activeClass?.id || !activeRole) return
    setLoading(true)
    try {
      const [wData, gData, sData, cData] = await Promise.all([
        fetchConductWeeks(activeClass.id),
        fetchStudyGroups(activeClass.id),
        fetchStudentsByRole(activeClass.id, activeRole),
        fetchCriteria(activeClass.id, { activeOnly: true }),
      ])
      setWeeks(wData)
      setGroups(gData)
      setStudents(sData.filter((s) => s.status === 'active'))
      setCriteria(cData)

      const firstOpen = wData.find((w) => w.status === 'open') || wData[0]
      if (firstOpen) setSelectedWeekId((prev) => prev || firstOpen.id)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setLoading(false)
    }
  }, [activeClass?.id, activeRole])

  const loadWeekEvents = useCallback(async () => {
    if (!activeClass?.id || !selectedWeekId) return
    try {
      const evData = await fetchConductEvents(activeClass.id, selectedWeekId)
      setEvents(evData)
    } catch (err) {
      toast.error(err.message)
    }
  }, [activeClass?.id, selectedWeekId])

  useEffect(() => {
    loadBaseData()
  }, [loadBaseData])

  useEffect(() => {
    loadWeekEvents()
  }, [loadWeekEvents])

  const selectedWeek = weeks.find((w) => w.id === selectedWeekId) || null
  const isWeekLocked = selectedWeek?.status === 'locked'

  const aliasMap = useMemo(() => buildStudentAliasMap(students), [students])

  const studentMap = useMemo(() => {
    const m = {}
    for (const s of students) m[s.id] = s
    return m
  }, [students])

  const visibleStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase()
    return students.filter((s) => {
      if (activeRole !== 'group_leader' && groupFilter !== 'all' && s.group_id !== groupFilter) {
        return false
      }
      if (!q) return true
      return (
        getStudentDisplayName(s, aliasMap, privacyMode).toLowerCase().includes(q) ||
        s.student_code.toLowerCase().includes(q)
      )
    })
  }, [students, studentSearch, groupFilter, activeRole, aliasMap, privacyMode])

  const visibleCriteria = useMemo(
    () => criteria.filter((c) => c.type === criterionTab),
    [criteria, criterionTab]
  )

  const selectedCriterion = criteria.find((c) => c.id === selectedCriterionId) || null

  async function handleSubmit(e) {
    e.preventDefault()
    if (!selectedWeekId || isWeekLocked) {
      toast.error('Tuần thi đua hiện tại không khả dụng hoặc đã khóa.')
      return
    }
    if (!selectedStudentId) {
      toast.error('Bước 1: Vui lòng chọn học sinh.')
      return
    }
    if (!selectedCriterion) {
      toast.error('Bước 2: Vui lòng chọn tiêu chí ghi nhận.')
      return
    }

    setSubmitting(true)
    try {
      await createConductEvent({
        classId: activeClass.id,
        weekId: selectedWeekId,
        studentId: selectedStudentId,
        criterionId: selectedCriterion.id,
        pointsSnapshot: selectedCriterion.default_points,
        eventDate,
        note,
        createdBy: user.id,
        isTeacher,
      })
      const st = studentMap[selectedStudentId]
      toast.success(
        isTeacher
          ? `Đã ghi nhận và duyệt ngay cho em ${st?.full_name || ''}.`
          : `Đã gửi ghi nhận cho em ${st?.full_name || ''} (chờ GVCN duyệt).`
      )
      setSelectedStudentId('')
      setNote('')
      await loadWeekEvents()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  async function handleWithdraw(ev) {
    const ok = window.confirm('Bạn muốn rút lại (xóa) bản ghi đang chờ duyệt này?')
    if (!ok) return
    try {
      await deletePendingConductEvent(ev.id)
      toast.success('Đã rút lại bản ghi.')
      await loadWeekEvents()
    } catch (err) {
      toast.error(err.message)
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          {isTeacher && (
            <Link
              to="/conduct/review"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:underline mb-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Quay lại Kiểm duyệt & Tổng hợp</span>
            </Link>
          )}
          <h1 className="text-xl font-bold text-slate-900">
            Ghi nhận Nề nếp & Thành tích
          </h1>
          <p className="text-sm text-slate-500">
            {isTeacher
              ? 'Bản ghi do GVCN tạo sẽ được tính vào kết quả tuần ngay.'
              : 'Ghi nhận các trường hợp phát sinh trong tuần để GVCN kiểm duyệt.'}
          </p>
        </div>

        <select
          value={selectedWeekId}
          onChange={(e) => setSelectedWeekId(e.target.value)}
          className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-medium"
          aria-label="Chọn tuần thi đua"
        >
          {weeks.map((w) => (
            <option key={w.id} value={w.id}>
              Tuần {w.week_number} ({w.status === 'open' ? 'Đang mở' : 'Đã khóa'})
            </option>
          ))}
        </select>
      </div>

      {/* Chuyển tab Ghi nhận / Lịch sử tuần */}
      <div className="flex gap-2 bg-slate-200/70 p-1 rounded-xl w-full sm:w-fit">
        <button
          type="button"
          onClick={() => setTab('form')}
          className={`flex-1 sm:flex-initial min-h-[40px] px-4 py-2 rounded-lg text-sm font-medium flex items-center justify-center gap-2 ${
            tab === 'form' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
          }`}
        >
          <PlusCircle className="w-4 h-4" />
          <span>Ghi nhận mới</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('history')}
          className={`flex-1 sm:flex-initial min-h-[40px] px-4 py-2 rounded-lg text-sm font-medium flex items-center justify-center gap-2 ${
            tab === 'history' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>Đã ghi tuần này ({events.length})</span>
        </button>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Đang tải danh sách học sinh và tiêu chí...
        </div>
      ) : tab === 'form' ? (
        isWeekLocked || !selectedWeek ? (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 text-center text-sm text-amber-900">
            {!selectedWeek
              ? 'GVCN chưa mở kỳ tuần thi đua nào.'
              : `Tuần ${selectedWeek.week_number} đã được GVCN chốt khóa. Vui lòng chuyển sang tuần đang mở.`}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* BƯỚC 1: CHỌN HỌC SINH */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 md:p-5 space-y-3">
              <div className="font-semibold text-sm text-slate-900">
                1. Chọn học sinh
                {selectedStudentId && studentMap[selectedStudentId] && (
                  <span className="ml-2 text-blue-700 font-bold">
                    — {getStudentDisplayName(studentMap[selectedStudentId], aliasMap, privacyMode)}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    placeholder="Gõ tên để tìm nhanh..."
                    className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                {activeRole !== 'group_leader' && (
                  <select
                    value={groupFilter}
                    onChange={(e) => setGroupFilter(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                  >
                    <option value="all">Tất cả các tổ</option>
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="max-h-48 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-1">
                {visibleStudents.map((s) => {
                  const active = selectedStudentId === s.id
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedStudentId(s.id)}
                      className={`min-h-[44px] px-3 py-2 rounded-xl border text-left transition-all flex items-center justify-between gap-2 cursor-pointer ${
                        active
                          ? 'bg-blue-600 border-blue-600 text-white shadow-xs'
                          : 'bg-slate-50 border-slate-200 text-slate-800 hover:border-blue-300'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">
                          {getStudentDisplayName(s, aliasMap, privacyMode)}
                        </div>
                        <div className={`text-[11px] ${active ? 'text-blue-100' : 'text-slate-500'}`}>
                          {s.student_code} • {s.group_name}
                        </div>
                      </div>
                      {active && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* BƯỚC 2: CHỌN TIÊU CHÍ */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 md:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="font-semibold text-sm text-slate-900">
                  2. Chọn nội dung ghi nhận
                </div>
                <div className="flex gap-1.5 bg-slate-100 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setCriterionTab('bonus')
                      setSelectedCriterionId('')
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                      criterionTab === 'bonus'
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-600'
                    }`}
                  >
                    Thành tích / Cộng điểm (+)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCriterionTab('penalty')
                      setSelectedCriterionId('')
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                      criterionTab === 'penalty'
                        ? 'bg-rose-600 text-white'
                        : 'text-slate-600'
                    }`}
                  >
                    Nề nếp / Nhắc nhở (-)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {visibleCriteria.map((c) => {
                  const active = selectedCriterionId === c.id
                  const isBonus = c.type === 'bonus'
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedCriterionId(c.id)}
                      className={`min-h-[48px] px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-2 cursor-pointer transition-all ${
                        active
                          ? isBonus
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'bg-rose-600 border-rose-600 text-white'
                          : 'bg-white border-slate-200 hover:border-slate-400 text-slate-800'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium leading-snug">{c.name}</div>
                        <div className={`text-[11px] ${active ? 'text-white/80' : 'text-slate-500'}`}>
                          {c.category}
                        </div>
                      </div>
                      <span
                        className={`text-xs font-bold px-2 py-1 rounded-lg shrink-0 ${
                          active
                            ? 'bg-white/20 text-white'
                            : isBonus
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {c.default_points > 0 ? `+${c.default_points}đ` : `${c.default_points}đ`}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* BƯỚC 3: NGÀY, GHI CHÚ & GỬI */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 md:p-5 space-y-3.5">
              <div className="font-semibold text-sm text-slate-900">
                3. Xác nhận thông tin & Gửi
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Ngày xảy ra
                  </label>
                  <input
                    type="date"
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    required
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Ghi chú ngắn (tùy chọn)
                  </label>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="VD: Tiết 2 môn Toán / Hỗ trợ bạn trực nhật..."
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || !selectedStudentId || !selectedCriterionId}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold text-sm cursor-pointer transition-colors"
              >
                {submitting
                  ? 'Đang gửi dữ liệu...'
                  : isTeacher
                  ? 'Lưu và duyệt ngay'
                  : 'Gửi GVCN kiểm duyệt'}
              </button>
            </div>
          </form>
        )
      ) : (
        /* LỊCH SỬ BẢN GHI TRONG TUẦN */
        <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
          {events.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Chưa có sự kiện nào được ghi nhận trong tuần này.
            </div>
          ) : (
            events.map((ev) => {
              const st = studentMap[ev.student_id]
              const badge = STATUS_BADGE[ev.status] || STATUS_BADGE.pending
              const canWithdraw =
                !isWeekLocked && ev.status === 'pending' && ev.created_by === user?.id

              return (
                <div key={ev.id} className="p-4 flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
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
                      {ev.conduct_criteria?.name || 'Tiêu chí đã ẩn'}
                    </div>
                    <div className="text-xs text-slate-500">
                      Ngày {ev.event_date}
                      {ev.note ? ` • Ghi chú: ${ev.note}` : ''}
                      {ev.review_note ? ` • Phản hồi GVCN: ${ev.review_note}` : ''}
                    </div>
                  </div>

                  {canWithdraw && (
                    <button
                      type="button"
                      onClick={() => handleWithdraw(ev)}
                      className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Rút lại</span>
                    </button>
                  )}
                </div>
              )
            })
          )}
        </div>
      )}
    </div>
  )
}
