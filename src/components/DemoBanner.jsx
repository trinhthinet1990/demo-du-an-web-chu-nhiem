import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ChevronDown,
  GraduationCap,
  LogOut,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  UserCog,
  Users,
} from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '../context/AuthContext'
import { signOut } from '../services/authService'

const ROLE_SWITCH_OPTIONS = [
  {
    key: 'teacher',
    label: 'Giáo viên chủ nhiệm',
    sub: 'Admin Demo • Toàn quyền lớp',
    icon: ShieldCheck,
    color: 'text-blue-700 bg-blue-50',
  },
  {
    key: 'parent',
    label: 'Phụ huynh',
    sub: 'Xem của con & xác nhận tin',
    icon: Users,
    color: 'text-purple-700 bg-purple-50',
  },
  {
    key: 'student',
    label: 'Học sinh',
    sub: 'Xem tiến bộ cá nhân & bảng tin',
    icon: GraduationCap,
    color: 'text-amber-700 bg-amber-50',
  },
  {
    key: 'officer',
    label: 'Ban cán sự lớp',
    sub: 'Ghi nhận nề nếp toàn lớp',
    icon: UserCog,
    color: 'text-emerald-700 bg-emerald-50',
  },
  {
    key: 'leader',
    label: 'Tổ trưởng Tổ 1',
    sub: 'Ghi nhận trong phạm vi Tổ 1',
    icon: Users,
    color: 'text-teal-700 bg-teal-50',
  },
]

export default function DemoBanner() {
  const { user, activeRole, switchDemoRole, resetDemoData } = useAuth()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)

  useEffect(() => {
    function handleClickOutside(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false)
      }
    }
    if (menuOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [menuOpen])

  async function handleSelectRole(opt) {
    setMenuOpen(false)
    await switchDemoRole(opt.key)
    toast.success(`Đã chuyển sang vai trò: ${opt.label}`)
    navigate('/dashboard', { replace: true })
  }

  async function handleGoLogin() {
    setMenuOpen(false)
    await signOut()
    navigate('/login', { replace: true })
  }

  function handleResetData() {
    const ok = window.confirm(
      'Đặt lại toàn bộ dữ liệu giả lập trên trình duyệt về trạng thái gốc?\nMọi thay đổi thêm/sửa/xóa thử nghiệm sẽ được hoàn tác.'
    )
    if (!ok) return
    resetDemoData()
    toast.success('Đã đặt lại dữ liệu gốc thành công!')
  }

  return (
    <div className="sticky top-0 z-50 min-h-[40px] bg-slate-900 text-white border-b border-slate-700/80 px-3 py-1.5 shadow-sm">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] sm:text-[11px] font-extrabold tracking-wide shrink-0">
            <Sparkles className="w-3 h-3" />
            <span>BẢN DEMO DỮ LIỆU GIẢ LẬP</span>
          </span>
          <span className="hidden lg:inline text-[11px] text-slate-300 truncate">
            Lưu trữ cục bộ trên trình duyệt (localStorage) • Phục vụ chấm SKKN
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-semibold transition-colors cursor-pointer"
            >
              <UserCog className="w-3.5 h-3.5 shrink-0" />
              <span>Đổi vai trò</span>
              <ChevronDown className="w-3 h-3 shrink-0" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-1.5 w-64 rounded-2xl bg-white text-slate-800 shadow-xl border border-slate-200 p-1.5 z-50">
                <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Chọn vai trò trải nghiệm
                </div>
                {ROLE_SWITCH_OPTIONS.map((opt) => {
                  const Icon = opt.icon
                  const isCurrent =
                    user &&
                    ((opt.key === 'teacher' && activeRole === 'homeroom_teacher') ||
                      (opt.key === 'parent' && activeRole === 'parent') ||
                      (opt.key === 'student' && activeRole === 'student') ||
                      (opt.key === 'officer' && activeRole === 'class_officer') ||
                      (opt.key === 'leader' && activeRole === 'group_leader'))
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => handleSelectRole(opt)}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                        isCurrent ? 'bg-blue-50 ring-1 ring-blue-200' : 'hover:bg-slate-50'
                      }`}
                    >
                      <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${opt.color}`}>
                        <Icon className="w-4 h-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-slate-900 flex items-center justify-between">
                          <span>{opt.label}</span>
                          {isCurrent && (
                            <span className="text-[10px] text-blue-600 font-bold">Đang dùng</span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-500 truncate">{opt.sub}</div>
                      </div>
                    </button>
                  )
                })}

                {user && (
                  <>
                    <div className="my-1 border-t border-slate-100" />
                    <button
                      type="button"
                      onClick={handleGoLogin}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Về màn hình đăng nhập</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleResetData}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-100 text-[11px] font-semibold transition-colors cursor-pointer"
            title="Khôi phục toàn bộ dữ liệu giả lập về mặc định ban đầu"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Đặt lại dữ liệu gốc</span>
            <span className="sm:hidden">Đặt lại</span>
          </button>
        </div>
      </div>
    </div>
  )
}
