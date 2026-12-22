import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  Copy,
  GraduationCap,
  KeyRound,
  School,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '../context/AuthContext'
import { DEMO_INVITE_CODE } from '../lib/demoStore'
import { signInAsDemoRole, signInWithInviteCode } from '../services/authService'

export default function LoginPage() {
  const { user, memberships, loading } = useAuth()
  const navigate = useNavigate()
  const [inviteCode, setInviteCode] = useState('')
  const [inviteError, setInviteError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (!loading && user) {
    return <Navigate to={memberships.length > 0 ? '/dashboard' : '/join'} replace />
  }

  async function handleQuickEnter(roleKey, label) {
    setSubmitting(true)
    setInviteError('')
    try {
      await signInAsDemoRole(roleKey)
      toast.success(`Đã vào chế độ Demo với vai trò ${label}!`)
      navigate('/dashboard', { replace: true })
    } catch (err) {
      toast.error(err.message)
      setSubmitting(false)
    }
  }

  async function handleInviteSubmit(e) {
    e.preventDefault()
    const clean = inviteCode.trim().toUpperCase()
    if (!clean) {
      const msg = `Vui lòng nhập mã mời (mã hướng dẫn: ${DEMO_INVITE_CODE}).`
      setInviteError(msg)
      toast.error(msg)
      return
    }

    setSubmitting(true)
    setInviteError('')
    try {
      const res = await signInWithInviteCode(clean)
      toast.success(`Mã mời hợp lệ! Đã vào lớp ${res.class_name}.`)
      navigate('/dashboard', { replace: true })
    } catch (err) {
      setInviteError(err.message)
      toast.error(err.message)
      setSubmitting(false)
    }
  }

  function handleFillDemoCode() {
    setInviteCode(DEMO_INVITE_CODE)
    setInviteError('')
    navigator.clipboard?.writeText(DEMO_INVITE_CODE).catch(() => {})
    toast.success(`Đã điền nhanh mã mời ${DEMO_INVITE_CODE}!`)
  }

  return (
    <div className="min-h-[calc(100vh-40px)] bg-gradient-to-br from-slate-50 via-blue-50/40 to-cyan-50/40 flex items-center justify-center p-4">
      <div className="max-w-md w-full space-y-4">
        <div className="bg-white rounded-3xl shadow-sm border border-slate-200/90 p-6 md:p-8 space-y-6">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center mx-auto shadow-md">
              <School className="w-8 h-8" />
            </div>
            <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200 text-[11px] font-bold">
              <Sparkles className="w-3 h-3" />
              <span>Bản Demo thuần Frontend • Chấm SKKN</span>
            </div>
            <h1 className="text-xl font-extrabold text-slate-900">
              Quản lý lớp học trực tuyến
            </h1>
            <p className="text-sm text-slate-500">
              Trường THPT Nam Tiền Hải • Lớp mẫu 11A5-DEMO
            </p>
          </div>

          {/* 2 nút trải nghiệm 1-chạm */}
          <div className="space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400 text-center">
              Trải nghiệm nhanh 1 chạm
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleQuickEnter('teacher', 'GVCN')}
              className="w-full min-h-[50px] px-4 py-3 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:brightness-105 disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2.5 shadow-sm transition-all cursor-pointer"
            >
              <UserCheck className="w-5 h-5 shrink-0" />
              <span>Vào thử GVCN</span>
            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={() => handleQuickEnter('student_parent', 'Học sinh / Phụ huynh')}
              className="w-full min-h-[50px] px-4 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2.5 shadow-sm transition-all cursor-pointer"
            >
              <GraduationCap className="w-5 h-5 shrink-0" />
              <span>Vào thử Học sinh/Phụ huynh</span>
            </button>
          </div>

          {/* Đường kẻ phân cách */}
          <div className="relative flex items-center justify-center">
            <div className="border-t border-slate-200 w-full" />
            <span className="bg-white px-3 text-xs font-medium text-slate-400 shrink-0">
              hoặc nhập mã mời
            </span>
            <div className="border-t border-slate-200 w-full" />
          </div>

          {/* Khung nhập mã mời */}
          <form onSubmit={handleInviteSubmit} className="space-y-3">
            <div className="p-3 rounded-2xl bg-blue-50/70 border border-blue-200/80 flex items-center justify-between gap-2">
              <div className="text-xs text-blue-900 leading-snug">
                Mã mời dùng thử:{' '}
                <code className="font-mono font-extrabold text-blue-700 bg-white px-2 py-0.5 rounded-lg border border-blue-200 tracking-wider">
                  {DEMO_INVITE_CODE}
                </code>
              </div>
              <button
                type="button"
                onClick={handleFillDemoCode}
                className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg bg-white hover:bg-blue-100 text-blue-700 border border-blue-200 shrink-0 cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                <span>Điền nhanh</span>
              </button>
            </div>

            <div>
              <label
                htmlFor="demo-invite-code"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Mã mời tham gia lớp
              </label>
              <div className="relative">
                <KeyRound className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="demo-invite-code"
                  type="text"
                  value={inviteCode}
                  onChange={(e) => {
                    setInviteCode(e.target.value.toUpperCase())
                    if (inviteError) setInviteError('')
                  }}
                  placeholder={`Nhập ${DEMO_INVITE_CODE}`}
                  autoComplete="off"
                  className={`w-full min-h-[48px] pl-11 pr-4 py-2.5 rounded-xl border font-mono text-base tracking-wider uppercase focus:outline-none focus:ring-2 ${
                    inviteError
                      ? 'border-rose-400 bg-rose-50/50 focus:ring-rose-400'
                      : 'border-slate-300 focus:ring-blue-500'
                  }`}
                />
              </div>

              {inviteError && (
                <div className="mt-2 flex items-start gap-1.5 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{inviteError}</span>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white font-semibold text-sm transition-colors cursor-pointer"
            >
              {submitting ? 'Đang kiểm tra mã mời...' : 'Xác nhận mã mời & Vào lớp'}
            </button>
          </form>

          <div className="pt-4 border-t border-slate-100 flex items-start gap-2.5 text-xs text-slate-500">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Đã ngắt Supabase và Google OAuth thật. Toàn bộ <strong>40 học sinh, điểm thi đua và bảng tin</strong> là dữ liệu giả lập lưu trên trình duyệt (<code className="bg-slate-100 px-1 rounded">localStorage</code>).
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
