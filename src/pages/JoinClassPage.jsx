import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertCircle, ArrowLeft, KeyRound, LogOut, School } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '../context/AuthContext'
import { ROLE_LABELS } from '../config/roles'
import { DEMO_INVITE_CODE } from '../lib/demoStore'
import { redeemInviteCode, signOut } from '../services/authService'

export default function JoinClassPage() {
  const { user, profile, memberships, refreshUserData } = useAuth()
  const [code, setCode] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const navigate = useNavigate()

  async function handleRedeem(e) {
    e.preventDefault()
    const clean = code.trim().toUpperCase()
    if (!clean) {
      const msg = `Vui lòng nhập mã mời (mã thử nghiệm: ${DEMO_INVITE_CODE}).`
      setErrorMsg(msg)
      toast.error(msg)
      return
    }

    setSubmitting(true)
    setErrorMsg('')
    try {
      const result = await redeemInviteCode(clean)
      await refreshUserData()
      toast.success(
        `Đã tham gia lớp ${result?.class_name || ''} với vai trò ${
          ROLE_LABELS[result?.role] || result?.role
        }!`
      )
      navigate('/dashboard', { replace: true })
    } catch (err) {
      setErrorMsg(err.message)
      toast.error(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  async function handleLogout() {
    await signOut()
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-[calc(100vh-40px)] bg-slate-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-sm border border-slate-200 p-6 md:p-8 space-y-6">
        <div className="flex items-center justify-between">
          {memberships.length > 0 ? (
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Quay lại lớp</span>
            </button>
          ) : (
            <div className="flex items-center gap-2 text-blue-700 font-bold text-sm">
              <School className="w-5 h-5" />
              <span>THPT Nam Tiền Hải</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:bg-red-50 px-2.5 py-1.5 rounded-lg cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Đăng xuất</span>
          </button>
        </div>

        <div className="space-y-1.5">
          <h1 className="text-xl font-bold text-slate-900">
            Nhập mã mời tham gia lớp
          </h1>
          <p className="text-sm text-slate-600">
            Xin chào <strong>{profile?.full_name || user?.email}</strong>.{' '}
            {memberships.length === 0
              ? 'Vui lòng nhập Mã mời do Giáo viên chủ nhiệm cấp.'
              : 'Bạn có thể nhập thêm mã mời do GVCN tạo trong mục Quản lý lớp (hoặc mã mẫu bên dưới).'}
          </p>
        </div>

        <form onSubmit={handleRedeem} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Mã mời (dùng thử: <code className="font-mono font-bold text-blue-700">{DEMO_INVITE_CODE}</code>)
            </label>
            <div className="relative">
              <KeyRound className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.toUpperCase())
                  if (errorMsg) setErrorMsg('')
                }}
                placeholder={`VD: ${DEMO_INVITE_CODE}`}
                className={`w-full min-h-[48px] pl-11 pr-4 py-2.5 rounded-xl border font-mono text-base tracking-wider uppercase focus:outline-none focus:ring-2 ${
                  errorMsg
                    ? 'border-rose-400 bg-rose-50/50 focus:ring-rose-400'
                    : 'border-slate-300 focus:ring-blue-500'
                }`}
                autoComplete="off"
              />
            </div>
            {errorMsg && (
              <div className="mt-2 flex items-start gap-1.5 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold text-sm transition-colors cursor-pointer"
          >
            {submitting ? 'Đang xác thực mã mời...' : 'Xác nhận tham gia lớp'}
          </button>
        </form>

        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1">
          <div className="font-semibold text-slate-700">Thông tin tài khoản Demo:</div>
          <div>Email: {user?.email}</div>
          <div className="text-slate-500 pt-1">
            Mẹo: Nhập mã <code className="bg-slate-200 px-1 rounded font-mono font-bold">{DEMO_INVITE_CODE}</code> hoặc mã mời 1 lần do GVCN vừa tạo ở trang Quản lý lớp.
          </div>
        </div>
      </div>
    </div>
  )
}
