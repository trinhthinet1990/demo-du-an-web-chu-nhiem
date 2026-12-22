import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  History,
  KeyRound,
  RefreshCw,
  ShieldAlert,
  UserX,
  Users,
} from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '../context/AuthContext'
import { INVITABLE_ROLES, ROLE_BADGE_STYLES, ROLE_LABELS } from '../config/roles'
import {
  fetchClassGroupsAndStudents,
  fetchClassInvitations,
  fetchClassMembers,
  generateInviteCode,
  revokeInvitation,
  updateMemberStatus,
} from '../services/authService'
import {
  fetchAuditLogs,
  fetchFullClassBackupData,
} from '../services/progressAndBackupService'
import {
  downloadCsvFile,
  downloadJsonFile,
  formatDateTimeVN,
} from '../utils/exportUtils'
import {
  buildStudentAliasMap,
  getStudentDisplayName,
  maskEmail,
} from '../utils/privacyHelpers'

const AUDIT_ACTION_LABELS = {
  CREATE_INVITE: 'Tạo mã mời 1 lần',
  REDEEM_INVITE: 'Sử dụng mã mời tham gia lớp',
  APPROVE_EVENT: 'Duyệt sự kiện thi đua',
  REJECT_EVENT: 'Từ chối sự kiện thi đua',
  LOCK_WEEK: 'Chốt khóa tuần thi đua',
  ADJUST_AFTER_LOCK: 'Điều chỉnh điểm sau khi chốt',
}

export default function ClassSettingsPage() {
  const { activeClass, privacyMode } = useAuth()
  const [tab, setTab] = useState('invites')
  const [loading, setLoading] = useState(true)

  const [groups, setGroups] = useState([])
  const [students, setStudents] = useState([])
  const [invites, setInvites] = useState([])
  const [members, setMembers] = useState([])
  const [auditLogs, setAuditLogs] = useState([])
  const aliasMap = useMemo(() => buildStudentAliasMap(students), [students])

  // Form tạo mã mời
  const [role, setRole] = useState('class_officer')
  const [groupId, setGroupId] = useState('')
  const [studentId, setStudentId] = useState('')
  const [relationship, setRelationship] = useState('Mẹ')
  const [expiresDays, setExpiresDays] = useState(7)
  const [creating, setCreating] = useState(false)
  const [latestCode, setLatestCode] = useState('')
  const [copiedKey, setCopiedKey] = useState('')
  const [exporting, setExporting] = useState(false)

  const loadAll = useCallback(async () => {
    if (!activeClass?.id) return
    setLoading(true)
    try {
      const [{ groups: g, students: s }, inv, mem, logs] = await Promise.all([
        fetchClassGroupsAndStudents(activeClass.id),
        fetchClassInvitations(activeClass.id),
        fetchClassMembers(activeClass.id),
        fetchAuditLogs(activeClass.id),
      ])
      setGroups(g)
      setStudents(s)
      setInvites(inv)
      setMembers(mem)
      setAuditLogs(logs)
    } catch (err) {
      toast.error(`Không tải được dữ liệu quản lý lớp: ${err.message}`)
    } finally {
      setLoading(false)
    }
  }, [activeClass?.id])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  async function handleCreateInvite(e) {
    e.preventDefault()
    if (role === 'group_leader' && !groupId) {
      toast.error('Vui lòng chọn Tổ học tập cho Tổ trưởng.')
      return
    }
    if ((role === 'student' || role === 'parent') && !studentId) {
      toast.error('Vui lòng chọn học sinh tương ứng.')
      return
    }

    setCreating(true)
    try {
      const code = await generateInviteCode({
        classId: activeClass.id,
        role,
        groupId: role === 'group_leader' ? groupId : null,
        studentId: role === 'student' || role === 'parent' ? studentId : null,
        relationship: role === 'parent' ? relationship : null,
        expiresDays,
      })
      setLatestCode(code)
      toast.success(`Đã tạo mã mời: ${code}`)
      await loadAll()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setCreating(false)
    }
  }

  async function handleRevokeInvite(inviteId) {
    try {
      await revokeInvitation(inviteId)
      toast.success('Đã thu hồi mã mời.')
      await loadAll()
    } catch (err) {
      toast.error(err.message)
    }
  }

  async function handleToggleMember(member) {
    const nextStatus = member.status === 'active' ? 'revoked' : 'active'
    try {
      await updateMemberStatus(member.id, nextStatus)
      toast.success(
        nextStatus === 'revoked'
          ? 'Đã thu hồi quyền truy cập của thành viên này.'
          : 'Đã khôi phục quyền truy cập.'
      )
      await loadAll()
    } catch (err) {
      toast.error(err.message)
    }
  }

  async function handleExportBackup(mode) {
    setExporting(true)
    try {
      const backup = await fetchFullClassBackupData(activeClass.id)
      const dateTag = new Date().toISOString().slice(0, 10)
      const safeName = (activeClass.name || 'lop').replace(/\s+/g, '_')

      if (mode === 'json') {
        downloadJsonFile(`backup_${safeName}_${dateTag}.json`, backup)
        toast.success('Đã tải bản sao lưu toàn bộ lớp (JSON).')
        return
      }

      const groupMap = Object.fromEntries(backup.study_groups.map((g) => [g.id, g.name]))

      if (mode === 'students_csv') {
        const headers = [
          'Mã HS',
          'Họ và tên',
          'Tổ',
          'Ngày sinh',
          'Giới tính',
          'Hàng bàn',
          'Cột ghế',
          'Phụ huynh',
          'SĐT phụ huynh',
          'Sở trường',
          'Trạng thái',
        ]
        const rows = backup.students.map((s) => [
          s.student_code,
          s.full_name,
          groupMap[s.group_id] || '',
          s.date_of_birth || '',
          s.gender || '',
          s.seat_row || '',
          s.seat_col || '',
          s.parent_contact_name || '',
          s.parent_contact_phone || '',
          s.strengths || '',
          s.status,
        ])
        downloadCsvFile(`danh_sach_hs_${safeName}_${dateTag}.csv`, headers, rows)
        toast.success('Đã xuất danh sách học sinh (CSV chuẩn tiếng Việt Excel).')
        return
      }

      if (mode === 'conduct_csv') {
        const studentMap = Object.fromEntries(backup.students.map((s) => [s.id, s]))
        const weekMap = Object.fromEntries(backup.conduct_weeks.map((w) => [w.id, w.week_number]))
        const critMap = Object.fromEntries(backup.conduct_criteria.map((c) => [c.id, c]))

        const headers = [
          'Tuần',
          'Ngày',
          'Mã HS',
          'Họ và tên',
          'Tổ',
          'Tiêu chí',
          'Nhóm tiêu chí',
          'Điểm',
          'Trạng thái',
          'Ghi chú',
          'Lý do duyệt / điều chỉnh',
        ]
        const rows = backup.conduct_events.map((ev) => {
          const st = studentMap[ev.student_id]
          const cr = critMap[ev.criterion_id]
          return [
            weekMap[ev.week_id] ? `Tuần ${weekMap[ev.week_id]}` : '',
            ev.event_date,
            st?.student_code || '',
            st?.full_name || '',
            groupMap[ev.group_id] || '',
            cr?.name || '',
            cr?.category || '',
            ev.points_snapshot,
            ev.status,
            ev.note || '',
            ev.review_note || '',
          ]
        })
        downloadCsvFile(`thi_dua_${safeName}_${dateTag}.csv`, headers, rows)
        toast.success('Đã xuất bảng dữ liệu thi đua (CSV phục vụ thống kê & SKKN).')
      }
    } catch (err) {
      toast.error(`Lỗi khi xuất sao lưu: ${err.message}`)
    } finally {
      setExporting(false)
    }
  }

  function copyText(text, key, successMsg) {
    navigator.clipboard?.writeText(text)
    setCopiedKey(key)
    toast.success(successMsg)
    setTimeout(() => setCopiedKey(''), 2000)
  }

  function buildZaloMessage(code) {
    const appUrl = window.location.origin
    return `Kính gửi anh/chị/em, mời tham gia Nền tảng quản lý lớp ${activeClass?.name} (THPT Nam Tiền Hải).\n1. Mở link bằng Chrome/Safari: ${appUrl}\n2. Đăng nhập bằng tài khoản Google\n3. Nhập mã mời cá nhân (chỉ dùng 1 lần): ${code}\n(Lưu ý: không chia sẻ mã này cho người khác).`
  }

  function getInviteStatus(inv) {
    if (inv.used_by) return { label: 'Đã sử dụng', style: 'bg-emerald-50 text-emerald-700' }
    if (inv.is_revoked) return { label: 'Đã thu hồi', style: 'bg-slate-100 text-slate-500' }
    if (new Date(inv.expires_at) < new Date()) return { label: 'Hết hạn', style: 'bg-amber-50 text-amber-700' }
    return { label: 'Còn hiệu lực', style: 'bg-blue-50 text-blue-700' }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Quản lý lớp {activeClass?.name}
          </h1>
          <p className="text-sm text-slate-500">
            Mã mời, thành viên, nhật ký kiểm toán và sao lưu dữ liệu định kỳ.
          </p>
        </div>
        <button
          type="button"
          onClick={loadAll}
          disabled={loading}
          className="inline-flex items-center gap-1.5 text-sm font-medium px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Tải lại</span>
        </button>
      </div>

      {/* 4 Tab quản trị */}
      <div className="grid grid-cols-2 sm:flex gap-1.5 bg-slate-200/70 p-1 rounded-xl sm:w-fit">
        <button
          type="button"
          onClick={() => setTab('invites')}
          className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 ${
            tab === 'invites' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
          }`}
        >
          <KeyRound className="w-4 h-4" />
          <span>Mã mời ({invites.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('members')}
          className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 ${
            tab === 'members' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Thành viên ({members.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('audit')}
          className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 ${
            tab === 'audit' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
          }`}
        >
          <History className="w-4 h-4" />
          <span>Nhật ký ({auditLogs.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('backup')}
          className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 ${
            tab === 'backup' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
          }`}
        >
          <Download className="w-4 h-4" />
          <span>Sao lưu</span>
        </button>
      </div>

      {/* TAB 1: MÃ MỜI */}
      {tab === 'invites' && (
        <div className="space-y-5">
          <form
            onSubmit={handleCreateInvite}
            className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
          >
            <h2 className="font-semibold text-slate-900">Tạo mã mời mới (dùng 1 lần)</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Vai trò được cấp
                </label>
                <select
                  value={role}
                  onChange={(e) => {
                    setRole(e.target.value)
                    setGroupId('')
                    setStudentId('')
                  }}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                >
                  {INVITABLE_ROLES.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Thời hạn hiệu lực (ngày)
                </label>
                <select
                  value={expiresDays}
                  onChange={(e) => setExpiresDays(Number(e.target.value))}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                >
                  <option value={3}>3 ngày</option>
                  <option value={7}>7 ngày (khuyên dùng)</option>
                  <option value={14}>14 ngày</option>
                </select>
              </div>

              {role === 'group_leader' && (
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Chọn Tổ phụ trách
                  </label>
                  <select
                    value={groupId}
                    onChange={(e) => setGroupId(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                    required
                  >
                    <option value="">-- Chọn tổ học tập --</option>
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {(role === 'student' || role === 'parent') && (
                <div className={role === 'parent' ? '' : 'sm:col-span-2'}>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Chọn Học sinh liên kết
                  </label>
                  <select
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                    required
                  >
                    <option value="">-- Chọn học sinh trong lớp --</option>
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.student_code} – {getStudentDisplayName(s, aliasMap, privacyMode)}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {role === 'parent' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Mối quan hệ với học sinh
                  </label>
                  <select
                    value={relationship}
                    onChange={(e) => setRelationship(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                  >
                    <option value="Mẹ">Mẹ</option>
                    <option value="Bố">Bố</option>
                    <option value="Người giám hộ">Người giám hộ</option>
                  </select>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={creating}
              className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold text-sm cursor-pointer"
            >
              {creating ? 'Đang tạo mã...' : 'Tạo mã mời 1 lần'}
            </button>

            {latestCode && (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2.5">
                <div className="text-xs font-semibold text-emerald-800">
                  Mã mời vừa tạo thành công (gửi riêng cho người nhận):
                </div>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-mono text-lg font-bold tracking-wider text-emerald-950">
                    {latestCode}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => copyText(latestCode, 'latest', 'Đã sao chép mã mời!')}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-100"
                    >
                      {copiedKey === 'latest' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>Chép mã</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        copyText(
                          buildZaloMessage(latestCode),
                          'latest-msg',
                          'Đã sao chép tin nhắn hướng dẫn gửi Zalo!'
                        )
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg bg-emerald-700 text-white hover:bg-emerald-800"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Chép tin nhắn Zalo</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </form>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 font-semibold text-sm text-slate-800">
              Lịch sử mã mời đã tạo
            </div>

            {invites.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500">Chưa có mã mời nào được tạo.</div>
            ) : (
              <div className="divide-y divide-slate-100">
                {invites.map((inv) => {
                  const st = getInviteStatus(inv)
                  const isUsable = !inv.used_by && !inv.is_revoked && new Date(inv.expires_at) >= new Date()
                  return (
                    <div key={inv.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-bold text-sm text-slate-900">{inv.code}</span>
                          <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${st.style}`}>
                            {st.label}
                          </span>
                          <span className="text-xs text-slate-600 font-medium">{ROLE_LABELS[inv.role]}</span>
                        </div>
                        <div className="text-xs text-slate-500 space-x-2">
                          {inv.study_groups?.name && <span>Phụ trách: {inv.study_groups.name}</span>}
                          {inv.students?.full_name && (
                            <span>
                              Học sinh: {inv.students.student_code} –{' '}
                              {privacyMode
                                ? aliasMap.byCode[inv.students.student_code] || 'HS ẩn danh'
                                : inv.students.full_name}
                              {inv.relationship ? ` (${inv.relationship})` : ''}
                            </span>
                          )}
                          {inv.used_profile && (
                            <span className="text-emerald-700">
                              • Đã dùng bởi:{' '}
                              {privacyMode
                                ? ROLE_LABELS[inv.role] || 'Thành viên'
                                : inv.used_profile.full_name}{' '}
                              ({maskEmail(inv.used_profile.email, privacyMode)})
                            </span>
                          )}
                        </div>
                      </div>

                      {isUsable && (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => copyText(buildZaloMessage(inv.code), inv.id, 'Đã sao chép tin nhắn mời!')}
                            className="text-xs font-medium px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700"
                          >
                            Chép tin nhắn
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRevokeInvite(inv.id)}
                            className="text-xs font-medium px-3 py-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
                          >
                            Thu hồi
                          </button>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: THÀNH VIÊN */}
      {tab === 'members' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 font-semibold text-sm text-slate-800">
            Danh sách tài khoản đã tham gia lớp
          </div>
          <div className="divide-y divide-slate-100">
            {members.map((m) => {
              const isTeacherRow = m.role === 'homeroom_teacher'
              return (
                <div key={m.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-sm text-slate-900">
                        {privacyMode && !isTeacherRow
                          ? ROLE_LABELS[m.role] || 'Thành viên lớp'
                          : m.profiles?.full_name || 'Chưa rõ tên'}
                      </span>
                      <span
                        className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${
                          ROLE_BADGE_STYLES[m.role] || 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {ROLE_LABELS[m.role]}
                        {m.study_groups?.name ? ` – ${m.study_groups.name}` : ''}
                      </span>
                      {m.status === 'revoked' && (
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-red-50 text-red-700">
                          Đã thu hồi quyền
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500">
                      {maskEmail(m.profiles?.email, privacyMode)}
                    </div>
                  </div>

                  {!isTeacherRow && (
                    <button
                      type="button"
                      onClick={() => handleToggleMember(m)}
                      className={`inline-flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-lg border shrink-0 ${
                        m.status === 'active'
                          ? 'border-red-200 text-red-600 hover:bg-red-50'
                          : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                      }`}
                    >
                      {m.status === 'active' ? (
                        <>
                          <UserX className="w-3.5 h-3.5" />
                          <span>Thu hồi quyền</span>
                        </>
                      ) : (
                        <>
                          <ShieldAlert className="w-3.5 h-3.5" />
                          <span>Khôi phục quyền</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* TAB 3: NHẬT KÝ KIỂM TOÁN (AUDIT LOG) */}
      {tab === 'audit' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <span className="font-semibold text-sm text-slate-800">
              Nhật ký thao tác trọng yếu (Chỉ đọc, không thể sửa xóa)
            </span>
          </div>
          {auditLogs.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">
              Chưa có dòng nhật ký nào được ghi nhận.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {auditLogs.map((log) => (
                <div key={log.id} className="p-4 space-y-1">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-800">
                      {AUDIT_ACTION_LABELS[log.action] || log.action}
                    </span>
                    <span className="text-xs text-slate-400">
                      {formatDateTimeVN(log.created_at)}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600">
                    Người thực hiện:{' '}
                    <strong>
                      {privacyMode
                        ? log.actor?.email
                          ? maskEmail(log.actor.email, true)
                          : 'Tài khoản lớp'
                        : log.actor?.full_name || log.actor?.email || 'Hệ thống'}
                    </strong>
                  </div>
                  {log.reason && (
                    <div className="text-xs text-blue-800 bg-blue-50 px-2.5 py-1.5 rounded-lg">
                      Lý do: {log.reason}
                    </div>
                  )}
                  {(log.old_data || log.new_data) && (
                    <div className="text-[11px] font-mono text-slate-500 break-all">
                      {log.old_data ? `Cũ: ${JSON.stringify(log.old_data)} → ` : ''}
                      {log.new_data ? `Mới: ${JSON.stringify(log.new_data)}` : ''}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: SAO LƯU & XUẤT DỮ LIỆU SKKN */}
      {tab === 'backup' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div>
            <h2 className="font-bold text-slate-900 text-base">
              Sao lưu định kỳ & Xuất dữ liệu thống kê SKKN
            </h2>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              Trong bản Demo thuần Frontend, dữ liệu được lưu tạm trên trình duyệt (localStorage). GVCN vẫn có thể bấm tải bản sao lưu JSON/CSV để kiểm chứng quy trình lưu trữ và báo cáo SKKN.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div className="p-4 rounded-xl border border-slate-200 space-y-3 flex flex-col justify-between">
              <div className="space-y-1">
                <div className="font-semibold text-sm text-slate-900">Bản sao lưu đầy đủ (JSON)</div>
                <p className="text-xs text-slate-500">
                  Gồm toàn bộ danh sách HS, tổ, tiêu chí, tuần, sự kiện thi đua, bảng tin, xác nhận và Audit Log.
                </p>
              </div>
              <button
                type="button"
                disabled={exporting}
                onClick={() => handleExportBackup('json')}
                className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Tải file JSON</span>
              </button>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 space-y-3 flex flex-col justify-between">
              <div className="space-y-1">
                <div className="font-semibold text-sm text-slate-900">Hồ sơ học sinh (CSV Excel)</div>
                <p className="text-xs text-slate-500">
                  Mở trực tiếp bằng Excel hoặc Google Sheets không lỗi phông tiếng Việt.
                </p>
              </div>
              <button
                type="button"
                disabled={exporting}
                onClick={() => handleExportBackup('students_csv')}
                className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Xuất danh sách HS</span>
              </button>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 space-y-3 flex flex-col justify-between">
              <div className="space-y-1">
                <div className="font-semibold text-sm text-slate-900">Dữ liệu thi đua (CSV Excel)</div>
                <p className="text-xs text-slate-500">
                  Xuất toàn bộ sự kiện thi đua các tuần để vẽ biểu đồ minh chứng SKKN.
                </p>
              </div>
              <button
                type="button"
                disabled={exporting}
                onClick={() => handleExportBackup('conduct_csv')}
                className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Xuất bảng thi đua</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
