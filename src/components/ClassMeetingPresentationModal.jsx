import { useEffect, useMemo } from 'react'
import { Award, ShieldCheck, Sparkles, TrendingUp, Trophy, X } from 'lucide-react'
import { getStudentDisplayName } from '../utils/privacyHelpers'

export default function ClassMeetingPresentationModal({
  isOpen,
  onClose,
  classNameLabel,
  week,
  groupScores,
  studentScores,
  events,
  privacyMode = false,
  aliasMap = null,
}) {
  useEffect(() => {
    if (!isOpen) return
    function onKeyDown(e) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, onClose])

  // Chỉ lấy học sinh có điểm cộng tích cực và tổng điểm >= điểm nền (không bao giờ hiển thị HS bị trừ điểm)
  const topPositiveStudents = useMemo(() => {
    return (studentScores || [])
      .filter((s) => Number(s.bonus_points) > 0 && Number(s.total_score) >= Number(s.base_score))
      .sort((a, b) => Number(b.total_score) - Number(a.total_score) || Number(b.bonus_points) - Number(a.bonus_points))
      .slice(0, 8)
  }, [studentScores])

  // Thống kê tổng hợp ẩn danh theo nhóm tiêu chí (chỉ sự kiện đã duyệt/điều chỉnh)
  const approvedStats = useMemo(() => {
    const approved = (events || []).filter((e) => e.status === 'approved' || e.status === 'adjusted')
    const bonusCount = approved.filter((e) => e.points_snapshot > 0).length
    const penaltyCount = approved.filter((e) => e.points_snapshot < 0).length

    const penaltyByCriterion = {}
    for (const ev of approved) {
      if (ev.points_snapshot < 0) {
        const label = ev.conduct_criteria?.name || 'Nội dung nề nếp khác'
        penaltyByCriterion[label] = (penaltyByCriterion[label] || 0) + 1
      }
    }

    const commonReminders = Object.entries(penaltyByCriterion)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)

    return { bonusCount, penaltyCount, commonReminders }
  }, [events])

  if (!isOpen || !week) return null

  return (
    <div className="fixed inset-0 z-50 bg-slate-900 text-white overflow-y-auto">
      <div className="max-w-6xl mx-auto p-5 md:p-8 space-y-6">
        {/* Thanh tiêu đề trình chiếu */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-700 pb-5">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider px-3 py-1 rounded-full bg-blue-500/20 text-blue-300 border border-blue-400/30">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Tiết Sinh hoạt lớp • Chế độ trình chiếu nhân văn</span>
            </div>
            <h1 className="text-2xl md:text-4xl font-bold mt-2">
              Tổng kết thi đua Tuần {week.week_number} – Lớp {classNameLabel}
            </h1>
            <p className="text-slate-300 text-sm md:text-base mt-1">
              Thời gian: {week.start_date} đến {week.end_date}{' '}
              {week.status === 'locked' ? '• Đã chốt kết quả' : '• Số liệu đã duyệt hiện tại'}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium border border-slate-700 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
            <span>Thoát trình chiếu</span>
          </button>
        </div>

        {/* 1. Bảng xếp hạng các Tổ */}
        <section className="space-y-3">
          <div className="flex items-center gap-2 text-lg md:text-xl font-bold text-amber-300">
            <Trophy className="w-6 h-6" />
            <span>Thi đua tập thể theo Tổ</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {groupScores.map((g, idx) => {
              const isLeader = idx === 0
              return (
                <div
                  key={g.group_id}
                  className={`rounded-2xl p-5 border ${
                    isLeader
                      ? 'bg-gradient-to-br from-amber-500/20 to-amber-600/10 border-amber-400/50'
                      : 'bg-slate-800/80 border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-lg font-bold">{g.group_name}</span>
                    <span
                      className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                        isLeader
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-slate-700 text-slate-200'
                      }`}
                    >
                      Hạng {idx + 1}
                    </span>
                  </div>
                  <div className="text-4xl font-extrabold mt-3 text-white">
                    {Number(g.average_score).toFixed(1)}
                    <span className="text-sm font-normal text-slate-400 ml-1">đ TB</span>
                  </div>
                  <div className="mt-3 pt-3 border-t border-slate-700/70 flex items-center justify-between text-xs text-slate-300">
                    <span>Sĩ số: {g.student_count} HS</span>
                    <span className="text-emerald-400 font-semibold">
                      +{g.total_bonus} điểm cộng
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        </section>

        {/* 2. Tuyên dương cá nhân & Rút kinh nghiệm chung ẩn danh */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Cột trái: Tuyên dương */}
          <section className="bg-slate-800/80 border border-slate-700 rounded-2xl p-5 md:p-6 space-y-4">
            <div className="flex items-center gap-2 text-lg font-bold text-emerald-300">
              <Award className="w-5 h-5" />
              <span>Ghi nhận cá nhân tích cực trong tuần</span>
            </div>

            {topPositiveStudents.length === 0 ? (
              <p className="text-sm text-slate-400">
                Tuần này chưa có lượt ghi nhận điểm cộng cá nhân. Cả lớp cùng cố gắng phát biểu và tham gia hoạt động trong tuần tới!
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {topPositiveStudents.map((s) => (
                  <div
                    key={s.student_id}
                    className="p-3.5 rounded-xl bg-slate-900/70 border border-emerald-500/30 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-white truncate">
                        {getStudentDisplayName(s, aliasMap, privacyMode)}
                      </div>
                      <div className="text-xs text-slate-400">{s.group_name}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-sm font-bold text-emerald-400">
                        +{s.bonus_points}đ
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Tổng {s.total_score}đ
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Cột phải: Xu hướng nề nếp toàn lớp (ẩn tên cá nhân) */}
          <section className="bg-slate-800/80 border border-slate-700 rounded-2xl p-5 md:p-6 space-y-4">
            <div className="flex items-center gap-2 text-lg font-bold text-blue-300">
              <TrendingUp className="w-5 h-5" />
              <span>Bức tranh nề nếp chung toàn lớp</span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
                <div className="text-xs text-emerald-200">Lượt ghi nhận tích cực</div>
                <div className="text-3xl font-bold text-emerald-400 mt-1">
                  {approvedStats.bonusCount}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30">
                <div className="text-xs text-amber-200">Lượt cần nhắc nhở chung</div>
                <div className="text-3xl font-bold text-amber-300 mt-1">
                  {approvedStats.penaltyCount}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Các nội dung tập thể cần cùng nhau khắc phục tuần tới:
              </div>
              {approvedStats.commonReminders.length === 0 ? (
                <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-sm text-emerald-200">
                  Xuất sắc! Tuần này lớp không phát sinh lượt nhắc nhở nề nếp nào.
                </div>
              ) : (
                <div className="space-y-2">
                  {approvedStats.commonReminders.map(([label, count]) => (
                    <div
                      key={label}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-slate-900/70 border border-slate-700 text-sm"
                    >
                      <span className="text-slate-200">{label}</span>
                      <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 shrink-0">
                        {count} lượt
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-2 flex items-center gap-2 text-xs text-slate-400">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                Chế độ trình chiếu ẩn danh sách vi phạm cá nhân để tôn trọng quyền riêng tư học sinh.
              </span>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
