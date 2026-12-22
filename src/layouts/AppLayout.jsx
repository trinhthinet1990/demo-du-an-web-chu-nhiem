import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, KeyRound, LogOut, Rocket, School } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '../context/AuthContext'
import { getNavItemsForRole, ROLE_BADGE_STYLES, ROLE_LABELS } from '../config/roles'
import { signOut } from '../services/authService'
import { getUserDisplayInfo } from '../utils/displayHelpers'
import { maskEmail } from '../utils/privacyHelpers'

const ICON_3D_MAP = {
  LayoutDashboard: '/icons/home.svg',
  Users: '/icons/backpack.svg',
  ClipboardCheck: '/icons/trophy.svg',
  Megaphone: '/icons/megaphone.svg',
  Settings: '/icons/settings-gear.svg',
  PlusCircle: '/icons/pencil-note.svg',
  Award: '/icons/trophy.svg',
}

export default function AppLayout() {
  const {
    profile,
    user,
    memberships,
    activeMembership,
    activeClass,
    activeRole,
    setActiveMembershipId,
    privacyMode,
    togglePrivacyMode,
  } = useAuth()
  const navigate = useNavigate()
  const navItems = getNavItemsForRole(activeRole)
  const isTeacher = activeRole === 'homeroom_teacher'
  const display = getUserDisplayInfo({ profile, user, activeRole })
  const roleLabel = display.roleDisplay || ROLE_LABELS[activeRole] || activeRole

  async function handleLogout() {
    try {
      await signOut()
      toast.success('Đã đăng xuất an toàn.')
      navigate('/login', { replace: true })
    } catch (err) {
      toast.error(err.message)
    }
  }

  return (
    <div className="min-h-[calc(100vh-40px)] bg-slate-50/80 text-slate-800 flex flex-col md:flex-row">
      {/* Thanh bên dành cho Máy tính (Desktop Sidebar - gọn vừa màn hình laptop) */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:top-10 md:bottom-0 bg-white border-r border-slate-200/80 shadow-xs z-30">
        <div className="p-3.5 border-b border-slate-100">
          <div className="flex items-center gap-2 text-blue-700 font-bold text-sm">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <School className="w-4 h-4" />
            </div>
            <span className="leading-tight">THPT Nam Tiền Hải</span>
          </div>
          {activeClass && (
            <div className="mt-2.5 p-2.5 rounded-xl bg-gradient-to-br from-slate-50 to-blue-50/60 border border-blue-100">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800 truncate">
                  Lớp {activeClass.name}
                </span>
                <span className="text-[11px] text-slate-500 shrink-0">
                  {activeClass.school_year}
                </span>
              </div>
              <span
                className={`inline-block mt-1.5 text-[11px] font-medium px-2 py-0.5 rounded-full border ${
                  ROLE_BADGE_STYLES[activeRole] || 'bg-slate-100 text-slate-700'
                }`}
              >
                {roleLabel}
                {activeMembership?.study_groups?.name
                  ? ` – ${activeMembership.study_groups.name}`
                  : ''}
              </span>
            </div>
          )}
        </div>

        <nav className="flex-1 p-2.5 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const iconSrc = ICON_3D_MAP[item.icon] || ICON_3D_MAP.LayoutDashboard
            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) =>
                  `group flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-semibold transition-all ${
                    isActive
                      ? 'bg-gradient-to-r from-blue-50 to-cyan-50/80 text-blue-700 border border-blue-200/70 shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                  }`
                }
              >
                <img
                  src={iconSrc}
                  alt=""
                  className="w-6 h-6 object-contain shrink-0 transition-transform duration-200 group-hover:scale-110"
                />
                <span>{item.label}</span>
              </NavLink>
            )
          })}
        </nav>

        <div className="p-2.5 border-t border-slate-100 space-y-1">
          {memberships.length > 1 && (
            <select
              value={activeMembership?.id || ''}
              onChange={(e) => setActiveMembershipId(e.target.value)}
              className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white text-slate-700"
              aria-label="Chuyển đổi lớp hoặc vai trò"
            >
              {memberships.map((m) => (
                <option key={m.id} value={m.id}>
                  Lớp {m.classes?.name} – {ROLE_LABELS[m.role]}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => navigate('/join')}
            className="w-full flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>Nhập thêm mã mời lớp</span>
          </button>

          <div className="px-2.5 py-1 flex items-center gap-2">
            {display.avatarUrl && !privacyMode ? (
              <img
                src={display.avatarUrl}
                alt={display.fullName}
                className="w-7 h-7 rounded-full object-cover border border-slate-200 shrink-0"
              />
            ) : (
              <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                {display.initials}
              </div>
            )}
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-800 truncate">
                {display.fullName}
              </div>
              <div className="text-[10px] text-slate-500 truncate">
                {user?.email ? maskEmail(user.email, privacyMode) : roleLabel}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Đăng xuất</span>
          </button>
        </div>
      </aside>

      {/* Thanh tiêu đề gọn trên Điện thoại (Mobile Top Header) */}
      <header className="md:hidden relative z-20 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-3.5 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          {display.avatarUrl && !privacyMode ? (
            <img
              src={display.avatarUrl}
              alt={display.fullName}
              className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
              {display.initials}
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-sm text-slate-900 truncate">
                Lớp {activeClass?.name || '11A5'}
              </span>
              <span
                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border shrink-0 ${
                  ROLE_BADGE_STYLES[activeRole] || 'bg-slate-100 text-slate-700'
                }`}
              >
                {roleLabel}
              </span>
            </div>
            <div className="text-xs text-slate-500 truncate mt-0.5">
              {display.fullName}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {isTeacher && (
            <button
              type="button"
              role="switch"
              aria-checked={privacyMode}
              onClick={togglePrivacyMode}
              title={privacyMode ? 'Đang bật chế độ ẩn tên học sinh' : 'Bật chế độ ẩn tên học sinh'}
              className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-xl border text-[11px] font-semibold transition-colors ${
                privacyMode
                  ? 'bg-amber-50 border-amber-300 text-amber-800'
                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {privacyMode ? <EyeOff className="w-3.5 h-3.5 shrink-0" /> : <Eye className="w-3.5 h-3.5 shrink-0" />}
              <span>Ẩn tên HS</span>
            </button>
          )}
          {isTeacher && (
            <Link
              to="/conduct/review"
              title="Chế độ trình chiếu"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-purple-500 text-white text-xs font-semibold shadow-md"
            >
              <Rocket className="w-3.5 h-3.5" />
              <span className="hidden xs:inline">Trình chiếu</span>
            </Link>
          )}
          <button
            type="button"
            onClick={() => navigate('/join')}
            title="Nhập thêm mã mời"
            className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
          >
            <KeyRound className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={handleLogout}
            title="Đăng xuất"
            className="p-2 rounded-lg text-red-600 hover:bg-red-50"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Vùng nội dung chính + Desktop Top Header */}
      <div className="flex-1 md:pl-64 flex flex-col min-w-0">
        <header className="hidden md:flex sticky top-10 z-20 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-5 py-2.5 items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-600 min-w-0">
            <span className="font-semibold text-slate-900">
              Nền tảng quản lý lớp học trực tuyến
            </span>
            <span className="text-slate-300">•</span>
            <span className="truncate text-slate-500">
              Lớp {activeClass?.name || '11A5'} ({activeClass?.school_year || '2026-2027'})
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {isTeacher && (
              <button
                type="button"
                role="switch"
                aria-checked={privacyMode}
                onClick={togglePrivacyMode}
                title={privacyMode ? 'Tắt chế độ ẩn tên học sinh' : 'Bật chế độ ẩn tên học sinh khi chụp ảnh báo cáo'}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                  privacyMode
                    ? 'bg-amber-50 border-amber-300 text-amber-800 shadow-xs'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {privacyMode ? (
                  <EyeOff className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                ) : (
                  <Eye className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                )}
                <span>Ẩn tên HS</span>
                <span
                  aria-hidden="true"
                  className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                    privacyMode ? 'bg-amber-500' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                      privacyMode ? 'translate-x-3.5' : 'translate-x-0.5'
                    }`}
                  />
                </span>
              </button>
            )}
            {isTeacher && (
              <Link
                to="/conduct/review"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-purple-500 hover:brightness-105 text-white text-xs font-semibold shadow-md transition-all"
              >
                <Rocket className="w-3.5 h-3.5" />
                <span>Chế độ trình chiếu</span>
              </Link>
            )}
            <div className="flex items-center gap-2 pl-3 border-l border-slate-200">
              {display.avatarUrl && !privacyMode ? (
                <img
                  src={display.avatarUrl}
                  alt={display.fullName}
                  className="w-7 h-7 rounded-full object-cover border border-slate-200"
                />
              ) : (
                <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 text-white text-[11px] font-bold flex items-center justify-center">
                  {display.initials}
                </div>
              )}
              <div className="leading-tight">
                <div className="text-xs font-semibold text-slate-800">{display.fullName}</div>
                <div className="text-[10px] text-slate-500">{roleLabel}</div>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 pb-24 md:pb-6">
          <div className="max-w-6xl mx-auto p-4 md:p-5">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Thanh điều hướng đáy trên Điện thoại (Mobile Bottom Nav) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-sm border-t border-slate-200 px-1 py-1.5 flex items-center justify-around">
        {navItems.map((item) => {
          const iconSrc = ICON_3D_MAP[item.icon] || ICON_3D_MAP.LayoutDashboard
          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                `group flex flex-col items-center justify-center min-h-[46px] px-2 py-1 rounded-xl text-[11px] font-semibold transition-colors ${
                  isActive ? 'text-blue-700 bg-blue-50' : 'text-slate-500'
                }`
              }
            >
              <img
                src={iconSrc}
                alt=""
                className="w-6 h-6 object-contain mb-0.5 transition-transform duration-200 group-hover:scale-110"
              />
              <span className="truncate max-w-[68px]">{item.label}</span>
            </NavLink>
          )
        })}
      </nav>
    </div>
  )
}
