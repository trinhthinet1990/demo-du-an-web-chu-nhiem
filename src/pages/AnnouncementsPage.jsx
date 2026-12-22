import { useCallback, useEffect, useState } from 'react'
import {
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  Megaphone,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '../context/AuthContext'
import { ROLE_LABELS } from '../config/roles'
import {
  acknowledgeAnnouncement,
  createAnnouncement,
  deleteAnnouncement,
  fetchAnnouncementAckReport,
  fetchAnnouncementsWithMyAcks,
  updateAnnouncementStatus,
} from '../services/announcementService'
import { fetchMyLinkedStudents } from '../services/progressAndBackupService'
import { formatDateTimeVN } from '../utils/exportUtils'
import { buildStudentAliasMap, getStudentDisplayName } from '../utils/privacyHelpers'

const CATEGORIES = ['Kế hoạch tuần', 'Lịch thi / Kiểm tra', 'Họp phụ huynh', 'Hoạt động lớp', 'Thông báo chung']

const TARGET_OPTIONS = [
  { value: 'parent', label: 'Phụ huynh' },
  { value: 'student', label: 'Học sinh' },
  { value: 'class_officer', label: 'Ban cán sự lớp' },
  { value: 'group_leader', label: 'Tổ trưởng' },
]

export default function AnnouncementsPage() {
  const { user, activeClass, activeRole, privacyMode } = useAuth()
  const isTeacher = activeRole === 'homeroom_teacher'

  const [loading, setLoading] = useState(true)
  const [announcements, setAnnouncements] = useState([])
  const [linkedStudentIds, setLinkedStudentIds] = useState([])
  const [statusFilter, setStatusFilter] = useState('active')
  const [ackingId, setAckingId] = useState('')

  // Form đăng thông báo mới (GVCN)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('Kế hoạch tuần')
  const [content, setContent] = useState('')
  const [dueAt, setDueAt] = useState('')
  const [attachmentUrl, setAttachmentUrl] = useState('')
  const [targetRoles, setTargetRoles] = useState(['parent', 'student', 'class_officer', 'group_leader'])
  const [submitting, setSubmitting] = useState(false)

  // Modal đối soát xác nhận (GVCN)
  const [reportTarget, setReportTarget] = useState(null)
  const [reportData, setReportData] = useState(null)
  const [reportLoading, setReportLoading] = useState(false)
  const [reportTab, setReportTab] = useState('unconfirmed')

  const loadData = useCallback(async () => {
    if (!activeClass?.id || !user?.id) return
    setLoading(true)
    try {
      const [annData, myStudents] = await Promise.all([
        fetchAnnouncementsWithMyAcks(activeClass.id, user.id),
        activeRole === 'student' || activeRole === 'parent'
          ? fetchMyLinkedStudents(activeClass.id, user.id, activeRole)
          : Promise.resolve([]),
      ])
      setAnnouncements(annData)
      setLinkedStudentIds(myStudents.map((s) => s.id))
    } catch (err) {
      toast.error(err.message)
    } finally {
      setLoading(false)
    }
  }, [activeClass?.id, user?.id, activeRole])

  useEffect(() => {
    loadData()
  }, [loadData])

  function toggleTargetRole(roleVal) {
    setTargetRoles((prev) =>
      prev.includes(roleVal) ? prev.filter((r) => r !== roleVal) : [...prev, roleVal]
    )
  }

  async function handleCreate(e) {
    e.preventDefault()
    if (!title.trim() || !content.trim()) {
      toast.error('Vui lòng nhập đầy đủ tiêu đề và nội dung thông báo.')
      return
    }
    if (targetRoles.length === 0) {
      toast.error('Vui lòng chọn ít nhất một nhóm đối tượng nhận thông báo.')
      return
    }

    setSubmitting(true)
    try {
      await createAnnouncement(activeClass.id, user.id, {
        title,
        category,
        content,
        due_at: dueAt || null,
        attachment_url: attachmentUrl,
        target_roles: targetRoles,
      })
      toast.success('Đã đăng thông báo mới lên bảng tin lớp!')
      setTitle('')
      setContent('')
      setDueAt('')
      setAttachmentUrl('')
      setShowCreateForm(false)
      await loadData()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  async function handleAcknowledge(ann) {
    setAckingId(ann.id)
    try {
      await acknowledgeAnnouncement({
        announcementId: ann.id,
        userId: user.id,
        studentIds: linkedStudentIds,
      })
      toast.success('Đã ghi nhận xác nhận đọc thông báo!')
      await loadData()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setAckingId('')
    }
  }

  async function handleToggleStatus(ann) {
    const next = ann.status === 'active' ? 'closed' : 'active'
    try {
      await updateAnnouncementStatus(ann.id, next)
      toast.success(next === 'closed' ? 'Đã đóng thông báo.' : 'Đã mở lại thông báo.')
      await loadData()
    } catch (err) {
      toast.error(err.message)
    }
  }

  async function handleDelete(ann) {
    const ok = window.confirm(`Xóa thông báo "${ann.title}"? Lịch sử xác nhận của thông báo này cũng sẽ bị xóa.`)
    if (!ok) return
    try {
      await deleteAnnouncement(ann.id)
      toast.success('Đã xóa thông báo.')
      await loadData()
    } catch (err) {
      toast.error(err.message)
    }
  }

  async function openAckReport(ann) {
    setReportTarget(ann)
    setReportData(null)
    setReportTab('unconfirmed')
    setReportLoading(true)
    try {
      const data = await fetchAnnouncementAckReport(activeClass.id, ann)
      setReportData(data)
    } catch (err) {
      toast.error(err.message)
      setReportTarget(null)
    } finally {
      setReportLoading(false)
    }
  }

  function copyZaloAnnouncement(ann) {
    const link = `${window.location.origin}/announcements`
    const msg = `[Lớp ${activeClass?.name}] ${ann.title}\nKính mời Quý phụ huynh và các em mở đường link sau (bằng Chrome/Safari) để xem chi tiết và bấm Xác nhận đã đọc:\n${link}`
    navigator.clipboard?.writeText(msg)
    toast.success('Đã sao chép tin nhắn kèm link để dán vào nhóm Zalo!')
  }

  const visibleAnnouncements = announcements.filter((a) =>
    statusFilter === 'all' ? true : a.status === statusFilter
  )

  return (
    <div className="space-y-5">
      <div className="flex items-start sm:items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Bảng tin & Xác nhận</h1>
          <p className="text-sm text-slate-500">
            Lớp {activeClass?.name} • Thông báo tập trung, không lo trôi tin
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="min-h-[40px] px-3 py-2 rounded-xl bg-white border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Tải lại</span>
          </button>

          {isTeacher && (
            <button
              type="button"
              onClick={() => setShowCreateForm((prev) => !prev)}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{showCreateForm ? 'Đóng biểu mẫu' : 'Đăng thông báo'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Form đăng thông báo dành cho GVCN */}
      {isTeacher && showCreateForm && (
        <form
          onSubmit={handleCreate}
          className="bg-white rounded-2xl border border-blue-200 p-5 space-y-4 shadow-xs"
        >
          <h2 className="font-bold text-slate-900">Soạn thông báo mới</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tiêu đề thông báo <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="VD: Kế hoạch tuần 12 và lịch kiểm tra giữa kỳ"
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 text-sm"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Phân loại</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Thời hạn xác nhận / thực hiện (tùy chọn)
              </label>
              <input
                type="datetime-local"
                value={dueAt}
                onChange={(e) => setDueAt(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nội dung chi tiết <span className="text-red-500">*</span>
              </label>
              <textarea
                rows={4}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Nhập nội dung thông báo gửi tới phụ huynh và học sinh..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                required
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Đường link tài liệu đính kèm (Google Drive / Canva — tùy chọn)
              </label>
              <input
                type="url"
                value={attachmentUrl}
                onChange={(e) => setAttachmentUrl(e.target.value)}
                placeholder="https://drive.google.com/..."
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Đối tượng nhận thông báo
              </label>
              <div className="flex flex-wrap gap-2">
                {TARGET_OPTIONS.map((opt) => {
                  const checked = targetRoles.includes(opt.value)
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => toggleTargetRole(opt.value)}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                        checked
                          ? 'bg-blue-50 border-blue-400 text-blue-800'
                          : 'bg-slate-50 border-slate-200 text-slate-500'
                      }`}
                    >
                      {checked ? '✓ ' : ''}
                      {opt.label}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
            >
              {submitting ? 'Đang đăng...' : 'Đăng lên bảng tin'}
            </button>
          </div>
        </form>
      )}

      {/* Bộ lọc Đang hoạt động / Đã kết thúc */}
      <div className="flex gap-2 bg-slate-200/70 p-1 rounded-xl w-full sm:w-fit">
        <button
          type="button"
          onClick={() => setStatusFilter('active')}
          className={`flex-1 sm:flex-initial min-h-[38px] px-4 py-1.5 rounded-lg text-xs sm:text-sm font-medium ${
            statusFilter === 'active' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
          }`}
        >
          Đang mở ({announcements.filter((a) => a.status === 'active').length})
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter('all')}
          className={`flex-1 sm:flex-initial min-h-[38px] px-4 py-1.5 rounded-lg text-xs sm:text-sm font-medium ${
            statusFilter === 'all' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
          }`}
        >
          Tất cả ({announcements.length})
        </button>
      </div>

      {/* Danh sách thông báo */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Đang tải bảng tin lớp...
        </div>
      ) : visibleAnnouncements.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2">
          <Megaphone className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-sm text-slate-500">Chưa có thông báo nào trong mục này.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleAnnouncements.map((ann) => {
            const isClosed = ann.status === 'closed'
            const isAcked = Boolean(ann.myAck)
            return (
              <article
                key={ann.id}
                className={`bg-white rounded-2xl border p-5 space-y-3.5 ${
                  isClosed ? 'border-slate-200 opacity-75' : 'border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700">
                        {ann.category}
                      </span>
                      {isClosed && (
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-200 text-slate-600">
                          Đã kết thúc
                        </span>
                      )}
                      <span className="text-xs text-slate-400">
                        Đăng lúc {formatDateTimeVN(ann.created_at)}
                      </span>
                    </div>
                    <h2 className="text-base md:text-lg font-bold text-slate-900">
                      {ann.title}
                    </h2>
                  </div>

                  {isTeacher && (
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => copyZaloAnnouncement(ann)}
                        className="text-xs font-medium px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 inline-flex items-center gap-1"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>Link Zalo</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openAckReport(ann)}
                        className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Xem xác nhận</span>
                      </button>
                    </div>
                  )}
                </div>

                <div className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                  {ann.content}
                </div>

                {ann.attachment_url && (
                  <div>
                    <a
                      href={ann.attachment_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline bg-blue-50/70 px-3 py-2 rounded-xl"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Mở tài liệu đính kèm</span>
                    </a>
                  </div>
                )}

                <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs text-slate-500 space-y-1">
                    {ann.due_at && (
                      <div className="inline-flex items-center gap-1 text-amber-700 font-medium">
                        <Clock className="w-3.5 h-3.5" />
                        <span>Hạn xác nhận: {formatDateTimeVN(ann.due_at)}</span>
                      </div>
                    )}
                    {isTeacher && (
                      <div>
                        Đối tượng: {(ann.target_roles || []).map((r) => ROLE_LABELS[r] || r).join(', ')}
                      </div>
                    )}
                  </div>

                  {/* Nút xác nhận đã đọc cho PH / HS / Ban cán sự */}
                  {!isTeacher && (
                    isAcked ? (
                      <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>Đã xác nhận lúc {formatDateTimeVN(ann.myAck.acknowledged_at)}</span>
                      </div>
                    ) : !isClosed ? (
                      <button
                        type="button"
                        disabled={ackingId === ann.id}
                        onClick={() => handleAcknowledge(ann)}
                        className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{ackingId === ann.id ? 'Đang ghi nhận...' : 'Tôi đã đọc và xác nhận'}</span>
                      </button>
                    ) : null
                  )}

                  {/* Nút đóng/xóa dành cho GVCN */}
                  {isTeacher && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(ann)}
                        className="text-xs font-medium px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                      >
                        {isClosed ? 'Mở lại' : 'Đóng thông báo'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(ann)}
                        className="text-xs font-medium px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Xóa</span>
                      </button>
                    </div>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}

      {/* Modal xem danh sách Đã xác nhận / Chưa xác nhận (GVCN) */}
      {reportTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl max-h-[88vh] flex flex-col overflow-hidden shadow-xl">
            <div className="px-5 py-4 border-b border-slate-100 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-bold text-slate-900 text-base">Theo dõi xác nhận thông báo</h3>
                <p className="text-xs text-slate-500 truncate mt-0.5">{reportTarget.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {reportLoading || !reportData ? (
              <div className="p-8 text-center text-sm text-slate-500">Đang tổng hợp danh sách...</div>
            ) : (
              <div className="p-5 space-y-4 overflow-y-auto">
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                    <div className="text-xs text-emerald-700">Đã xác nhận</div>
                    <div className="text-2xl font-bold text-emerald-800">
                      {reportData.confirmed.length} / {reportData.totalTargets}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                    <div className="text-xs text-amber-800">Chưa xác nhận</div>
                    <div className="text-2xl font-bold text-amber-900">
                      {reportData.unconfirmed.length}
                    </div>
                  </div>
                </div>

                <div className="flex gap-2 bg-slate-100 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setReportTab('unconfirmed')}
                    className={`flex-1 py-2 rounded-lg text-xs font-semibold ${
                      reportTab === 'unconfirmed' ? 'bg-white text-amber-800 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    Chưa xác nhận ({reportData.unconfirmed.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setReportTab('confirmed')}
                    className={`flex-1 py-2 rounded-lg text-xs font-semibold ${
                      reportTab === 'confirmed' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    Đã xác nhận ({reportData.confirmed.length})
                  </button>
                </div>

                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                  {(() => {
                    const reportAliasMap = buildStudentAliasMap(reportData.studentList || [])
                    const getAckUserName = (u) => {
                      if (!privacyMode || u.role === 'homeroom_teacher') return u.full_name
                      if (u.role === 'student' && u.linkedStudents?.[0]) {
                        return getStudentDisplayName(u.linkedStudents[0], reportAliasMap, true)
                      }
                      if (u.role === 'parent' && u.linkedStudents?.length) {
                        const childCodes = u.linkedStudents
                          .map((s) => getStudentDisplayName(s, reportAliasMap, true))
                          .join(', ')
                        return `Phụ huynh ${childCodes}`
                      }
                      return ROLE_LABELS[u.role] || 'Thành viên lớp'
                    }
                    const getAckLinkedInfo = (u) => {
                      if (!u.linkedInfo) return null
                      if (!privacyMode) return u.linkedInfo
                      if (u.linkedStudents?.length) {
                        return u.linkedStudents
                          .map((s) => `${s.student_code} – ${getStudentDisplayName(s, reportAliasMap, true)}`)
                          .join(', ')
                      }
                      return null
                    }

                    return reportTab === 'unconfirmed' ? (
                      reportData.unconfirmed.length === 0 ? (
                        <div className="p-5 text-center text-xs text-emerald-700">
                          Tuyệt vời! 100% tài khoản thuộc đối tượng nhận đã xác nhận.
                        </div>
                      ) : (
                        reportData.unconfirmed.map((u) => {
                          const linkedText = getAckLinkedInfo(u)
                          return (
                            <div key={u.user_id} className="p-3 text-xs space-y-0.5">
                              <div className="font-semibold text-slate-900">
                                {getAckUserName(u)}{' '}
                                <span className="font-normal text-slate-500">({ROLE_LABELS[u.role]})</span>
                              </div>
                              {linkedText && <div className="text-slate-600">Liên kết: {linkedText}</div>}
                            </div>
                          )
                        })
                      )
                    ) : reportData.confirmed.length === 0 ? (
                      <div className="p-5 text-center text-xs text-slate-500">
                        Chưa có ai bấm xác nhận thông báo này.
                      </div>
                    ) : (
                      reportData.confirmed.map((u) => {
                        const linkedText = getAckLinkedInfo(u)
                        return (
                          <div key={u.user_id} className="p-3 text-xs flex items-start justify-between gap-2">
                            <div className="space-y-0.5">
                              <div className="font-semibold text-slate-900">
                                {getAckUserName(u)}{' '}
                                <span className="font-normal text-slate-500">({ROLE_LABELS[u.role]})</span>
                              </div>
                              {linkedText && <div className="text-slate-600">Liên kết: {linkedText}</div>}
                            </div>
                            <div className="text-right shrink-0">
                              <div className="text-emerald-700 font-medium">{formatDateTimeVN(u.acknowledged_at)}</div>
                              {reportTarget.due_at && (
                                <span
                                  className={`text-[10px] font-semibold ${
                                    u.onTime ? 'text-emerald-600' : 'text-amber-600'
                                  }`}
                                >
                                  {u.onTime ? 'Đúng hạn' : 'Sau hạn'}
                                </span>
                              )}
                            </div>
                          </div>
                        )
                      })
                    )
                  })()}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
