import { useCallback, useEffect, useState } from 'react'
import { Award, ShieldCheck, Trophy, User } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '../context/AuthContext'
import {
  fetchConductWeeks,
  fetchWeeklyGroupScores,
  fetchWeeklyStudentScores,
} from '../services/conductService'
import {
  fetchMyLinkedStudents,
  fetchStudentApprovedEvents,
} from '../services/progressAndBackupService'
import { formatDateVN } from '../utils/exportUtils'

function getRankInfo(score, base = 100) {
  if (score >= base) return { label: 'Tốt', style: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
  if (score >= base - 10) return { label: 'Khá', style: 'bg-blue-50 text-blue-700 border-blue-200' }
  return { label: 'Cần cố gắng', style: 'bg-amber-50 text-amber-800 border-amber-200' }
}

export default function MyProgressPage() {
  const { user, activeClass, activeRole } = useAuth()
  const isParent = activeRole === 'parent'

  const [loading, setLoading] = useState(true)
  const [linkedStudents, setLinkedStudents] = useState([])
  const [selectedStudentId, setSelectedStudentId] = useState('')
  const [weeks, setWeeks] = useState([])
  const [selectedWeekId, setSelectedWeekId] = useState('')

  const [myScore, setMyScore] = useState(null)
  const [myEvents, setMyEvents] = useState([])
  const [groupScores, setGroupScores] = useState([])

  const loadBase = useCallback(async () => {
    if (!activeClass?.id || !user?.id) return
    setLoading(true)
    try {
      const [studentsData, weeksData] = await Promise.all([
        fetchMyLinkedStudents(activeClass.id, user.id, activeRole),
        fetchConductWeeks(activeClass.id),
      ])
      setLinkedStudents(studentsData)
      setWeeks(weeksData)

      if (studentsData.length > 0) {
        setSelectedStudentId((prev) => prev || studentsData[0].id)
      }
      if (weeksData.length > 0) {
        setSelectedWeekId((prev) => prev || weeksData[0].id)
      }
    } catch (err) {
      toast.error(err.message)
    } finally {
      setLoading(false)
    }
  }, [activeClass?.id, user?.id, activeRole])

  const loadWeekProgress = useCallback(async () => {
    if (!activeClass?.id || !selectedWeekId || !selectedStudentId) return
    try {
      const [sScores, gScores, eventsData] = await Promise.all([
        fetchWeeklyStudentScores(activeClass.id, selectedWeekId),
        fetchWeeklyGroupScores(activeClass.id, selectedWeekId),
        fetchStudentApprovedEvents(activeClass.id, selectedWeekId, selectedStudentId),
      ])
      setMyScore(sScores.find((s) => s.student_id === selectedStudentId) || null)
      setGroupScores(gScores)
      setMyEvents(eventsData)
    } catch (err) {
      toast.error(err.message)
    }
  }, [activeClass?.id, selectedWeekId, selectedStudentId])

  useEffect(() => {
    loadBase()
  }, [loadBase])

  useEffect(() => {
    loadWeekProgress()
  }, [loadWeekProgress])

  const currentStudent = linkedStudents.find((s) => s.id === selectedStudentId) || null
  const currentWeek = weeks.find((w) => w.id === selectedWeekId) || null

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
        Đang tải thông tin cá nhân...
      </div>
    )
  }

  if (linkedStudents.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2">
        <User className="w-8 h-8 text-slate-300 mx-auto" />
        <h1 className="font-bold text-slate-900">Chưa có hồ sơ học sinh liên kết</h1>
        <p className="text-sm text-slate-500 max-w-md mx-auto">
          Tài khoản hiện chưa gắn với học sinh nào trong lớp {activeClass?.name}. Vui lòng liên hệ GVCN để nhận Mã mời liên kết.
        </p>
      </div>
    )
  }

  const baseScore = Number(myScore?.base_score ?? activeClass?.base_weekly_score ?? 100)
  const totalScore = Number(myScore?.total_score ?? baseScore)
  const rank = getRankInfo(totalScore, baseScore)

  return (
    <div className="space-y-5">
      <div className="flex items-start sm:items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {isParent ? 'Theo dõi tình hình của con' : 'Tiến bộ cá nhân'}
          </h1>
          <p className="text-sm text-slate-500">
            Chỉ hiển thị các sự kiện đã được GVCN kiểm duyệt và xác nhận.
          </p>
        </div>

        <select
          value={selectedWeekId}
          onChange={(e) => setSelectedWeekId(e.target.value)}
          className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold"
        >
          {weeks.map((w) => (
            <option key={w.id} value={w.id}>
              Tuần {w.week_number} ({w.status === 'locked' ? 'Đã chốt' : 'Đang mở'})
            </option>
          ))}
        </select>
      </div>

      {/* Bộ chọn con (chỉ hiện nếu phụ huynh có từ 2 con trở lên trong lớp) */}
      {linkedStudents.length > 1 && (
        <div className="flex gap-2 flex-wrap">
          {linkedStudents.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setSelectedStudentId(st.id)}
              className={`px-4 py-2 rounded-xl text-sm font-semibold border cursor-pointer ${
                st.id === selectedStudentId
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              {st.full_name} ({st.student_code})
            </button>
          ))}
        </div>
      )}

      {/* Thẻ thông tin hồ sơ & tổng điểm tuần */}
      {currentStudent && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div>
              <div className="text-xs font-mono text-slate-500">
                {currentStudent.student_code} • {currentStudent.group_name}
                {currentStudent.seat_row ? ` • Bàn ${currentStudent.seat_row} – Cột ${currentStudent.seat_col}` : ''}
              </div>
              <h2 className="text-lg font-bold text-slate-900 mt-0.5">
                {currentStudent.full_name}
              </h2>
            </div>

            <span className={`text-xs font-bold px-3 py-1 rounded-full border ${rank.style}`}>
              Xếp loại tuần: {rank.label}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-100">
              <div className="text-xs text-blue-700">Tổng điểm</div>
              <div className="text-2xl font-extrabold text-blue-900 mt-0.5">{totalScore}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-100">
              <div className="text-xs text-emerald-700">Điểm cộng</div>
              <div className="text-2xl font-extrabold text-emerald-800 mt-0.5">
                +{myScore?.bonus_points || 0}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-100">
              <div className="text-xs text-rose-700">Điểm trừ</div>
              <div className="text-2xl font-extrabold text-rose-800 mt-0.5">
                {myScore?.penalty_points || 0}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Lịch sử sự kiện đã duyệt của riêng học sinh */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-900">
            <Award className="w-4 h-4 text-blue-700" />
            <span>
              Chi tiết ghi nhận Tuần {currentWeek?.week_number || ''} ({myEvents.length})
            </span>
          </div>
        </div>

        {myEvents.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500">
            Tuần này chưa phát sinh lượt cộng hay trừ điểm nào được duyệt (giữ nguyên {baseScore} điểm nền).
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {myEvents.map((ev) => (
              <div key={ev.id} className="p-4 flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="font-medium text-sm text-slate-900">
                    {ev.conduct_criteria?.name || 'Nội dung ghi nhận'}
                  </div>
                  <div className="text-xs text-slate-500">
                    Ngày {formatDateVN(ev.event_date)} • {ev.conduct_criteria?.category}
                    {ev.note ? ` • Ghi chú: ${ev.note}` : ''}
                    {ev.status === 'adjusted' && ev.review_note
                      ? ` • GVCN điều chỉnh: ${ev.review_note}`
                      : ''}
                  </div>
                </div>
                <span
                  className={`text-xs font-bold px-2.5 py-1 rounded-lg shrink-0 ${
                    ev.points_snapshot > 0
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-rose-50 text-rose-700'
                  }`}
                >
                  {ev.points_snapshot > 0 ? `+${ev.points_snapshot}đ` : `${ev.points_snapshot}đ`}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Bảng điểm chung các Tổ (không lộ lỗi cá nhân bạn khác) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
        <div className="flex items-center gap-2 font-semibold text-sm text-slate-900">
          <Trophy className="w-4 h-4 text-amber-600" />
          <span>Xếp hạng thi đua tập thể các Tổ (Tuần {currentWeek?.week_number || ''})</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {groupScores.map((g, idx) => (
            <div
              key={g.group_id}
              className={`p-3 rounded-xl border ${
                g.group_id === currentStudent?.group_id
                  ? 'bg-blue-50/70 border-blue-300'
                  : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-800">{g.group_name}</span>
                <span className="text-slate-500">#{idx + 1}</span>
              </div>
              <div className="text-lg font-extrabold text-slate-900 mt-1">
                {Number(g.average_score).toFixed(1)}đ
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-500 pt-1">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>Thông tin cá nhân của các học sinh khác trong lớp được bảo mật hoàn toàn.</span>
        </div>
      </div>
    </div>
  )
}
