import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BellRing, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '../context/AuthContext'
import { ROLE_LABELS } from '../config/roles'
import { fetchTeacherDashboardStats } from '../services/progressAndBackupService'
import { getUserDisplayInfo } from '../utils/displayHelpers'

const GROUP_RANK_ITEMS = [
  {
    rank: 1,
    name: 'Tổ 1',
    icon: '/icons/medal-1.svg',
    barStyle: 'from-amber-400 via-yellow-400 to-orange-400',
    widthClass: 'w-full',
  },
  {
    rank: 2,
    name: 'Tổ 2',
    icon: '/icons/medal-2.svg',
    barStyle: 'from-sky-400 via-blue-500 to-indigo-500',
    widthClass: 'w-5/6',
  },
  {
    rank: 3,
    name: 'Tổ 3',
    icon: '/icons/medal-3.svg',
    barStyle: 'from-emerald-400 via-teal-500 to-cyan-500',
    widthClass: 'w-4/6',
  },
  {
    rank: 4,
    name: 'Tổ 4',
    icon: '/icons/medal-4.svg',
    barStyle: 'from-violet-400 via-purple-500 to-indigo-500',
    widthClass: 'w-3/6',
  },
]

export default function DashboardPage() {
  const { profile, user, activeClass, activeRole, activeMembership, privacyMode } = useAuth()
  const isTeacher = activeRole === 'homeroom_teacher'
  const isOfficer = activeRole === 'class_officer' || activeRole === 'group_leader'

  const [stats, setStats] = useState(null)

  useEffect(() => {
    if (!isTeacher || !activeClass?.id) return
    let mounted = true
    fetchTeacherDashboardStats(activeClass.id)
      .then((res) => {
        if (mounted) setStats(res)
      })
      .catch((err) => console.error('Lỗi tải số liệu Dashboard:', err))
    return () => {
      mounted = false
    }
  }, [isTeacher, activeClass?.id])

  const display = getUserDisplayInfo({ profile, user, activeRole })
  const roleLabel = display.roleDisplay || ROLE_LABELS[activeRole] || activeRole
  const classNameLabel = activeClass?.name || '11A5'

  // Đếm đúng số lượt ĐÃ xác nhận (stats.latestAckCount) trên sĩ số lớp (stats.studentCount)
  const confirmedAckCount = stats?.latestAckCount ?? 0
  const totalStudents = stats?.studentCount ?? 0
  const ackPercent =
    totalStudents > 0
      ? Math.min(100, Math.round((confirmedAckCount / totalStudents) * 100))
      : 0
  const ringRadius = 40
  const ringCircumference = 2 * Math.PI * ringRadius
  const ringOffset = ringCircumference - (ackPercent / 100) * ringCircumference

  function handleCopyZaloReminder() {
    const appUrl = `${window.location.origin}/announcements`
    const titlePart = stats?.latestAnnouncementTitle
      ? ` "${stats.latestAnnouncementTitle}"`
      : ' mới nhất'
    const message = `Kính mời Quý phụ huynh và các em học sinh Lớp ${classNameLabel} mở đường link sau (bằng Chrome/Safari) để xem thông báo${titlePart} và bấm "Tôi đã đọc và xác nhận":\n${appUrl}`
    navigator.clipboard?.writeText(message)
    toast.success('Đã sao chép lời nhắc gửi nhóm Zalo!')
  }

  const quickActions = isTeacher
    ? [
        {
          to: '/conduct/review',
          title: 'Kiểm duyệt & Thi đua tuần',
          desc: 'Duyệt sự kiện từ Ban cán sự, chốt tuần và mở Chế độ trình chiếu Sinh hoạt lớp.',
          iconSrc: '/icons/trophy.svg',
          iconBg: 'bg-amber-100/80 border border-amber-300/80',
        },
        {
          to: '/announcements',
          title: 'Bảng tin & Xác nhận đọc',
          desc: 'Đăng kế hoạch tuần, lấy link gửi Zalo và xem danh sách đã/chưa xác nhận.',
          iconSrc: '/icons/megaphone.svg',
          iconBg: 'bg-blue-50 border border-blue-200/80',
        },
        {
          to: '/students',
          title: 'Hồ sơ số & Sơ đồ lớp',
          desc: 'Tra cứu danh sách học sinh, gọi nhanh phụ huynh và xếp sơ đồ chỗ ngồi.',
          iconSrc: '/icons/backpack.svg',
          iconBg: 'bg-sky-50 border border-sky-200/80',
        },
        {
          to: '/settings/class',
          title: 'Mã mời, Nhật ký & Sao lưu',
          desc: 'Cấp mã mời 1 lần, kiểm soát thành viên, xem Audit Log và xuất sao lưu CSV/JSON.',
          iconSrc: '/icons/settings-gear.svg',
          iconBg: 'bg-indigo-50 border border-indigo-200/80',
        },
      ]
    : isOfficer
    ? [
        {
          to: '/conduct/record',
          title: 'Ghi nhận Nề nếp / Thành tích',
          desc: 'Cập nhật nhanh các sự kiện trong tuần để GVCN kiểm duyệt.',
          iconSrc: '/icons/pencil-note.svg',
          iconBg: 'bg-amber-100/80 border border-amber-300/80',
        },
        {
          to: '/students',
          title: 'Danh sách & Sơ đồ lớp',
          desc: 'Xem tên học sinh và chỗ ngồi trong phạm vi được giao.',
          iconSrc: '/icons/backpack.svg',
          iconBg: 'bg-sky-50 border border-sky-200/80',
        },
        {
          to: '/announcements',
          title: 'Bảng tin lớp học',
          desc: 'Xem kế hoạch tuần và bấm xác nhận đã đọc.',
          iconSrc: '/icons/megaphone.svg',
          iconBg: 'bg-blue-50 border border-blue-200/80',
        },
      ]
    : [
        {
          to: '/announcements',
          title: 'Bảng tin & Xác nhận',
          desc: 'Xem thông báo mới nhất từ GVCN và bấm xác nhận đã đọc.',
          iconSrc: '/icons/megaphone.svg',
          iconBg: 'bg-blue-50 border border-blue-200/80',
        },
        {
          to: '/my-progress',
          title: activeRole === 'parent' ? 'Tình hình của con' : 'Tiến bộ cá nhân',
          desc: 'Theo dõi điểm cộng–trừ, nề nếp và xếp loại thi đua tuần đã duyệt.',
          iconSrc: '/icons/trophy.svg',
          iconBg: 'bg-amber-100/80 border border-amber-300/80',
        },
      ]

  const kpiCards = [
    {
      to: '/students',
      label: 'Sĩ số lớp',
      value: stats ? stats.studentCount : '—',
      sub: 'Học sinh đang học',
      iconSrc: '/icons/students-group.svg',
      cardStyle:
        'bg-gradient-to-br from-sky-50 via-blue-50/70 to-white border-blue-200/80',
      valueColor: 'text-blue-950',
    },
    {
      to: '/conduct/review',
      label: 'Chờ kiểm duyệt',
      value: stats ? stats.pendingConductCount : '—',
      sub: 'Sự kiện từ Ban cán sự',
      iconSrc: '/icons/clock-alert.svg',
      cardStyle:
        stats?.pendingConductCount > 0
          ? 'bg-gradient-to-br from-amber-50 via-yellow-50/80 to-white border-amber-300'
          : 'bg-gradient-to-br from-amber-50/80 via-yellow-50/60 to-white border-amber-200/80',
      valueColor: 'text-amber-950',
    },
    {
      to: '/announcements',
      label: 'Bảng tin đang mở',
      value: stats ? stats.activeAnnouncementCount : '—',
      sub: 'Thông báo hoạt động',
      iconSrc: '/icons/bell-ring.svg',
      cardStyle:
        'bg-gradient-to-br from-violet-50 via-purple-50/70 to-white border-purple-200/80',
      valueColor: 'text-violet-950',
    },
    {
      to: '/announcements',
      label: 'Xác nhận tin mới',
      value: stats ? stats.latestAckCount : '—',
      sub: stats?.latestAnnouncementTitle || 'Chưa có thông báo',
      iconSrc: '/icons/check-badge.svg',
      cardStyle:
        'bg-gradient-to-br from-emerald-50 via-teal-50/70 to-white border-emerald-200/80',
      valueColor: 'text-emerald-950',
    },
  ]

  return (
    <div className="space-y-4">
      {/* 1. HERO BANNER + POLAROID CLASS FRAME (gọn chiều cao cho laptop) */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-500 p-4 md:p-5 text-white shadow-lg">
        {/* Vòng sáng trang trí nền */}
        <div className="pointer-events-none absolute -top-16 -right-16 h-52 w-52 rounded-full bg-white/15 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-20 left-1/3 h-44 w-44 rounded-full bg-cyan-300/20 blur-2xl" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/20 backdrop-blur-md border border-white/25 px-3 py-0.5 text-xs font-semibold text-white">
              <Sparkles className="w-3.5 h-3.5 text-amber-200" />
              <span>
                Lớp {classNameLabel} • Năm học {activeClass?.school_year || '2026-2027'}
              </span>
            </div>

            <div className="flex items-center gap-3">
              {display.avatarUrl && !privacyMode ? (
                <img
                  src={display.avatarUrl}
                  alt={display.fullName}
                  className="w-11 h-11 md:w-12 md:h-12 rounded-2xl object-cover border-2 border-white/70 shadow-md shrink-0"
                />
              ) : (
                <div className="w-11 h-11 md:w-12 md:h-12 rounded-2xl bg-white/20 backdrop-blur-md border border-white/40 text-white font-bold text-sm md:text-base flex items-center justify-center shadow-md shrink-0">
                  {display.initials}
                </div>
              )}
              <div>
                <h1 className="text-lg sm:text-xl md:text-2xl font-extrabold tracking-tight text-white">
                  Xin chào, {display.greetingName}! 👋
                </h1>
                <p className="text-xs text-blue-100 mt-0.5 flex items-center gap-2 flex-wrap">
                  <span>Vai trò hiện tại:</span>
                  <span className="inline-flex items-center rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold text-white border border-white/25">
                    {roleLabel}
                    {activeMembership?.study_groups?.name
                      ? ` (${activeMembership.study_groups.name})`
                      : ''}
                  </span>
                </p>
              </div>
            </div>

            <div className="pt-0.5 flex flex-wrap items-center gap-2.5">
              {isTeacher ? (
                <Link
                  to="/conduct/review"
                  className="inline-flex items-center gap-2 rounded-2xl bg-white text-blue-700 hover:bg-blue-50 px-4 py-2 text-xs sm:text-sm font-bold shadow-md transition-all hover:-translate-y-0.5"
                >
                  <span>🚀</span>
                  <span>Mở chế độ trình chiếu Sinh hoạt lớp</span>
                </Link>
              ) : isOfficer ? (
                <Link
                  to="/conduct/record"
                  className="inline-flex items-center gap-2 rounded-2xl bg-white text-blue-700 hover:bg-blue-50 px-4 py-2 text-xs sm:text-sm font-bold shadow-md transition-all hover:-translate-y-0.5"
                >
                  <span>🚀</span>
                  <span>Ghi nhận nhanh nề nếp hôm nay</span>
                </Link>
              ) : (
                <Link
                  to="/announcements"
                  className="inline-flex items-center gap-2 rounded-2xl bg-white text-blue-700 hover:bg-blue-50 px-4 py-2 text-xs sm:text-sm font-bold shadow-md transition-all hover:-translate-y-0.5"
                >
                  <span>📣</span>
                  <span>Xem bảng tin & xác nhận ngay</span>
                </Link>
              )}
            </div>
          </div>

          {/* Khung ảnh Polaroid tập thể lớp học */}
          <div className="w-full max-w-[210px] mx-auto lg:mx-0 shrink-0">
            <div className="bg-white rounded-2xl p-2 pb-2.5 shadow-xl rotate-1 sm:rotate-2 hover:rotate-0 transition-transform duration-300 border border-white/80">
              <div className="h-24 sm:h-28 overflow-hidden rounded-lg bg-slate-100">
                <img
                  src={privacyMode ? '/images/class-11a5.svg' : '/images/anh-tap-the-11a5.png'}
                  alt="Tập thể Lớp 11A5"
                  className="w-full h-full object-cover object-center rounded-lg"
                />
              </div>
              <div className="pt-1.5 text-center text-xs font-bold text-slate-700 tracking-wide">
                Tập thể Lớp 11A5
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. 4 THẺ KPI PASTEL GỌN NHẸ (GVCN) */}
      {isTeacher && (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {kpiCards.map((card) => (
            <Link
              key={card.label}
              to={card.to}
              className={`group rounded-2xl border px-4 py-3 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 flex items-center justify-between gap-3 ${card.cardStyle}`}
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-600">{card.label}</div>
                <div className={`text-xl md:text-2xl font-extrabold mt-0.5 ${card.valueColor}`}>
                  {card.value}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5 truncate max-w-[160px]">
                  {card.sub}
                </div>
              </div>
              <img
                src={card.iconSrc}
                alt=""
                className="w-10 h-10 object-contain shrink-0 transition-transform duration-200 group-hover:scale-110"
              />
            </Link>
          ))}
        </section>
      )}

      {/* 3. BENTO GRID: CHỨC NĂNG CHÍNH & CỘT PHẢI */}
      <section className={`grid grid-cols-1 ${isTeacher ? 'lg:grid-cols-12' : ''} gap-4`}>
        {/* Cột trái: Chức năng chính & Tiện ích */}
        <div className={`${isTeacher ? 'lg:col-span-7 xl:col-span-8' : ''} space-y-3`}>
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              Chức năng chính & Tiện ích
            </h2>
            <span className="text-xs text-slate-500">Chạm để mở nhanh</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {quickActions.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="group bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm hover:shadow-md hover:border-blue-300 hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start gap-3.5">
                  <div className={`rounded-2xl p-2.5 shrink-0 ${item.iconBg}`}>
                    <img
                      src={item.iconSrc}
                      alt=""
                      className="w-9 h-9 object-contain transition-transform duration-200 group-hover:scale-110"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-bold text-slate-900 text-sm md:text-base leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </div>

                <div className="flex justify-end">
                  <span className="inline-flex items-center gap-1 rounded-full bg-blue-600 group-hover:bg-blue-700 text-white text-xs font-semibold px-3.5 py-1.5 shadow-xs transition-colors">
                    <span>Truy cập</span>
                    <span className="transition-transform group-hover:translate-x-0.5">→</span>
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* Cột phải (GVCN): Tiến độ xác nhận đọc & Thi đua tổ tuần này */}
        {isTeacher && (
          <div className="lg:col-span-5 xl:col-span-4 space-y-3.5">
            {/* Tiến độ xác nhận đọc */}
            <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-bold text-slate-900 text-sm md:text-base">
                  Tiến độ xác nhận đọc
                </h2>
                <Link
                  to="/announcements"
                  className="text-xs font-semibold text-blue-600 hover:underline"
                >
                  Chi tiết
                </Link>
              </div>

              <div className="flex items-center gap-3.5">
                <div className="relative w-20 h-20 shrink-0">
                  <svg className="w-20 h-20 -rotate-90" viewBox="0 0 100 100">
                    <defs>
                      <linearGradient id="ackRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#06B6D4" />
                        <stop offset="50%" stopColor="#3B82F6" />
                        <stop offset="100%" stopColor="#6366F1" />
                      </linearGradient>
                    </defs>
                    <circle
                      cx="50"
                      cy="50"
                      r={ringRadius}
                      fill="none"
                      stroke="#E2E8F0"
                      strokeWidth="10"
                    />
                    <circle
                      cx="50"
                      cy="50"
                      r={ringRadius}
                      fill="none"
                      stroke="url(#ackRingGrad)"
                      strokeWidth="10"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                      className="transition-all duration-500"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-base font-extrabold text-slate-900">
                      {ackPercent}%
                    </span>
                  </div>
                </div>

                <div className="min-w-0 space-y-1">
                  <div className="text-xs font-semibold text-slate-800 line-clamp-2">
                    {stats?.latestAnnouncementTitle || 'Chưa có thông báo đang mở'}
                  </div>
                  <div className="text-xs text-slate-500">
                    Đã xác nhận:{' '}
                    <strong className="text-blue-700">
                      {stats ? `${confirmedAckCount}/${totalStudents}` : '—'}
                    </strong>{' '}
                    lượt
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCopyZaloReminder}
                className="w-full min-h-[40px] px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600 text-white text-xs font-semibold shadow-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-all"
              >
                <BellRing className="w-4 h-4" />
                <span>Nhắc qua Zalo</span>
              </button>
            </div>

            {/* Thi đua tổ tuần này */}
            <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <img
                    src="/icons/crown.svg"
                    alt=""
                    className="w-6 h-6 object-contain hover:scale-110 transition-transform"
                  />
                  <h2 className="font-bold text-slate-900 text-sm md:text-base">
                    Thi đua tổ tuần này
                  </h2>
                </div>
                <Link
                  to="/conduct/review"
                  className="text-xs font-semibold text-blue-600 hover:underline"
                >
                  Bảng điểm →
                </Link>
              </div>

              <div className="space-y-2">
                {GROUP_RANK_ITEMS.map((item) => (
                  <div
                    key={item.name}
                    className="group rounded-xl bg-slate-50/80 border border-slate-100 p-2 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 font-semibold text-slate-800">
                        <img
                          src={item.icon}
                          alt={`Top ${item.rank}`}
                          className="w-5 h-5 object-contain transition-transform group-hover:scale-110"
                        />
                        <span>{item.name}</span>
                      </div>
                      <span className="text-[11px] font-medium text-slate-500">
                        Top {item.rank}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
                      <div
                        className={`h-full rounded-full bg-gradient-to-r ${item.barStyle} ${item.widthClass}`}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <Link
                to="/conduct/review"
                className="block w-full text-center text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 py-2 rounded-xl transition-colors"
              >
                Mở Kiểm duyệt để xem điểm tuần thực tế →
              </Link>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
