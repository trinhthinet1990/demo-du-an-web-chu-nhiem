import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Grid2x2,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Users,
} from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '../context/AuthContext'
import {
  createStudent,
  fetchStudentsByRole,
  fetchStudyGroups,
  updateStudent,
  updateStudentSeat,
} from '../services/studentService'
import StudentFormModal from '../components/StudentFormModal'
import ClassroomSeatMap from '../components/ClassroomSeatMap'
import {
  buildStudentAliasMap,
  getStudentDisplayName,
  maskPhone,
} from '../utils/privacyHelpers'

function formatDateVN(dateStr) {
  if (!dateStr) return '—'
  const [y, m, d] = dateStr.split('-')
  return y && m && d ? `${d}/${m}/${y}` : dateStr
}

export default function StudentsPage() {
  const { activeClass, activeRole, activeMembership, privacyMode } = useAuth()
  const isTeacher = activeRole === 'homeroom_teacher'
  const isGroupLeader = activeRole === 'group_leader'

  const [tab, setTab] = useState('list')
  const [loading, setLoading] = useState(true)
  const [groups, setGroups] = useState([])
  const [students, setStudents] = useState([])

  // Bộ lọc
  const [search, setSearch] = useState('')
  const [groupFilter, setGroupFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('active')

  // Modal thêm/sửa (GVCN)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingStudent, setEditingStudent] = useState(null)

  const loadData = useCallback(async () => {
    if (!activeClass?.id || !activeRole) return
    setLoading(true)
    try {
      const [gData, sData] = await Promise.all([
        fetchStudyGroups(activeClass.id),
        fetchStudentsByRole(activeClass.id, activeRole),
      ])
      setGroups(gData)
      setStudents(sData)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setLoading(false)
    }
  }, [activeClass?.id, activeRole])

  useEffect(() => {
    loadData()
  }, [loadData])

  const aliasMap = useMemo(() => buildStudentAliasMap(students), [students])

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase()
    return students.filter((s) => {
      if (isTeacher && statusFilter !== 'all' && s.status !== statusFilter) {
        return false
      }
      if (!isGroupLeader && groupFilter !== 'all' && s.group_id !== groupFilter) {
        return false
      }
      if (!q) return true
      const displayName = getStudentDisplayName(s, aliasMap, privacyMode)
      return (
        (displayName || '').toLowerCase().includes(q) ||
        (s.student_code || '').toLowerCase().includes(q) ||
        (s.strengths || '').toLowerCase().includes(q)
      )
    })
  }, [students, search, groupFilter, statusFilter, isTeacher, isGroupLeader, aliasMap, privacyMode])

  function openCreateModal() {
    setEditingStudent(null)
    setModalOpen(true)
  }

  function openEditModal(student) {
    setEditingStudent(student)
    setModalOpen(true)
  }

  async function handleSaveStudent(formData) {
    if (editingStudent) {
      await updateStudent(editingStudent.id, formData)
      toast.success(`Đã cập nhật hồ sơ em ${formData.full_name}.`)
    } else {
      await createStudent(activeClass.id, formData)
      toast.success(`Đã thêm học sinh ${formData.full_name} vào lớp.`)
    }
    await loadData()
  }

  async function handleAssignSeat({ student, targetRow, targetCol, previousOccupant }) {
    // Bỏ chỗ ngồi
    if (!targetRow || !targetCol) {
      await updateStudentSeat(student.id, null, null)
      toast.success(`Đã bỏ vị trí chỗ ngồi của ${student.full_name}.`)
      await loadData()
      return
    }

    const oldRow = student.seat_row || null
    const oldCol = student.seat_col || null

    // Nếu vị trí đích đang có bạn khác ngồi -> tự động hoán đổi (hoặc chuyển bạn cũ sang chưa xếp chỗ)
    if (previousOccupant && previousOccupant.id !== student.id) {
      await updateStudentSeat(previousOccupant.id, oldRow, oldCol)
    }
    await updateStudentSeat(student.id, targetRow, targetCol)

    toast.success(
      previousOccupant && oldRow
        ? `Đã hoán đổi chỗ giữa ${student.full_name} và ${previousOccupant.full_name}.`
        : `Đã xếp ${student.full_name} vào Bàn ${targetRow} – Cột ${targetCol}.`
    )
    await loadData()
  }

  const activeCount = students.filter((s) => s.status === 'active').length

  return (
    <div className="space-y-5">
      {/* Tiêu đề & nút thao tác */}
      <div className="flex items-start sm:items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {isTeacher ? 'Hồ sơ số & Sơ đồ lớp' : 'Danh sách học sinh'}
          </h1>
          <p className="text-sm text-slate-500">
            Lớp {activeClass?.name} • {activeCount} học sinh đang theo dõi
            {isGroupLeader && activeMembership?.study_groups?.name
              ? ` (${activeMembership.study_groups.name})`
              : ''}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="min-h-[42px] px-3 py-2 rounded-xl bg-white border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Tải lại</span>
          </button>

          {isTeacher && (
            <button
              type="button"
              onClick={openCreateModal}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Thêm học sinh</span>
            </button>
          )}
        </div>
      </div>

      {/* Ghi chú bảo mật cho Ban cán sự */}
      {!isTeacher && (
        <div className="bg-blue-50 border border-blue-200 rounded-2xl p-3.5 flex items-start gap-2.5 text-xs text-blue-900">
          <Shield className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
          <span>
            Để bảo vệ quyền riêng tư gia đình, tài khoản Ban cán sự chỉ hiển thị Họ tên, Tổ và Chỗ ngồi phục vụ theo dõi thi đua (ẩn số điện thoại phụ huynh).
          </span>
        </div>
      )}

      {/* Chuyển tab Danh sách / Sơ đồ lớp */}
      <div className="flex gap-2 bg-slate-200/70 p-1 rounded-xl w-full sm:w-fit">
        <button
          type="button"
          onClick={() => setTab('list')}
          className={`flex-1 sm:flex-initial min-h-[40px] px-4 py-2 rounded-lg text-sm font-medium flex items-center justify-center gap-2 transition-colors ${
            tab === 'list' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Danh sách ({filteredStudents.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('seats')}
          className={`flex-1 sm:flex-initial min-h-[40px] px-4 py-2 rounded-lg text-sm font-medium flex items-center justify-center gap-2 transition-colors ${
            tab === 'seats' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
          }`}
        >
          <Grid2x2 className="w-4 h-4" />
          <span>Sơ đồ lớp</span>
        </button>
      </div>

      {tab === 'list' ? (
        <div className="space-y-4">
          {/* Thanh tìm kiếm & lọc */}
          <div className="bg-white rounded-2xl border border-slate-200 p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="relative sm:col-span-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm tên, mã HS..."
                className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {!isGroupLeader && (
              <select
                value={groupFilter}
                onChange={(e) => setGroupFilter(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                aria-label="Lọc theo tổ"
              >
                <option value="all">Tất cả các tổ</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            )}

            {isTeacher && (
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                aria-label="Lọc trạng thái"
              >
                <option value="active">Đang học ({activeCount})</option>
                <option value="all">Tất cả ({students.length})</option>
              </select>
            )}
          </div>

          {loading ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              Đang tải danh sách học sinh...
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              Không tìm thấy học sinh phù hợp với bộ lọc hiện tại.
            </div>
          ) : (
            <>
              {/* Giao diện thẻ gọn trên Điện thoại */}
              <div className="md:hidden space-y-2.5">
                {filteredStudents.map((s) => (
                  <div
                    key={s.id}
                    className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                            {s.student_code}
                          </span>
                          <span className="font-semibold text-sm text-slate-900">
                            {getStudentDisplayName(s, aliasMap, privacyMode)}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 mt-1 flex items-center gap-2 flex-wrap">
                          <span>{s.group_name}</span>
                          <span>•</span>
                          <span>
                            {s.seat_row && s.seat_col
                              ? `Bàn ${s.seat_row} – Cột ${s.seat_col}`
                              : 'Chưa xếp chỗ'}
                          </span>
                          {isTeacher && s.date_of_birth && (
                            <>
                              <span>•</span>
                              <span>NS: {formatDateVN(s.date_of_birth)}</span>
                            </>
                          )}
                        </div>
                      </div>

                      {isTeacher && (
                        <button
                          type="button"
                          onClick={() => openEditModal(s)}
                          className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 shrink-0"
                          aria-label={`Sửa ${getStudentDisplayName(s, aliasMap, privacyMode)}`}
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {isTeacher && s.strengths && (
                      <div className="text-xs text-slate-600">
                        <span className="font-medium text-slate-700">Sở trường:</span> {s.strengths}
                      </div>
                    )}

                    {isTeacher && (s.parent_contact_name || s.parent_contact_phone) && (
                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                        <div className="text-xs text-slate-600 truncate">
                          PH:{' '}
                          <strong className="text-slate-800">
                            {privacyMode
                              ? `Phụ huynh ${getStudentDisplayName(s, aliasMap, true)}`
                              : s.parent_contact_name || 'Chưa rõ'}
                          </strong>
                        </div>
                        {s.parent_contact_phone &&
                          (privacyMode ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                              <Phone className="w-3.5 h-3.5" />
                              <span>{maskPhone(s.parent_contact_phone, true)}</span>
                            </span>
                          ) : (
                            <a
                              href={`tel:${s.parent_contact_phone}`}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0"
                            >
                              <Phone className="w-3.5 h-3.5" />
                              <span>{s.parent_contact_phone}</span>
                            </a>
                          ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Giao diện bảng gọn trên Máy tính */}
              <div className="hidden md:block bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                        <th className="py-3 px-4 font-semibold">Mã HS</th>
                        <th className="py-3 px-4 font-semibold">Họ và tên</th>
                        <th className="py-3 px-4 font-semibold">Tổ</th>
                        <th className="py-3 px-4 font-semibold">Chỗ ngồi</th>
                        {isTeacher && <th className="py-3 px-4 font-semibold">Ngày sinh</th>}
                        {isTeacher && <th className="py-3 px-4 font-semibold">Liên hệ phụ huynh</th>}
                        {isTeacher && <th className="py-3 px-4 font-semibold">Sở trường</th>}
                        {isTeacher && <th className="py-3 px-4 font-semibold text-right">Thao tác</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredStudents.map((s) => (
                        <tr key={s.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-700">
                            {s.student_code}
                          </td>
                          <td className="py-3 px-4 font-medium text-slate-900">
                            {getStudentDisplayName(s, aliasMap, privacyMode)}
                            {s.status === 'transferred' && (
                              <span className="ml-2 text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-500">
                                Đã chuyển
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-slate-600">{s.group_name}</td>
                          <td className="py-3 px-4 text-slate-600">
                            {s.seat_row && s.seat_col
                              ? `Bàn ${s.seat_row} – Cột ${s.seat_col}`
                              : '—'}
                          </td>
                          {isTeacher && (
                            <td className="py-3 px-4 text-slate-600">
                              {formatDateVN(s.date_of_birth)}
                            </td>
                          )}
                          {isTeacher && (
                            <td className="py-3 px-4">
                              <div className="text-slate-800 text-xs font-medium">
                                {s.parent_contact_name
                                  ? privacyMode
                                    ? `Phụ huynh ${getStudentDisplayName(s, aliasMap, true)}`
                                    : s.parent_contact_name
                                  : '—'}
                              </div>
                              {s.parent_contact_phone &&
                                (privacyMode ? (
                                  <span className="text-xs text-emerald-700 font-mono">
                                    {maskPhone(s.parent_contact_phone, true)}
                                  </span>
                                ) : (
                                  <a
                                    href={`tel:${s.parent_contact_phone}`}
                                    className="text-xs text-emerald-700 hover:underline font-mono"
                                  >
                                    {s.parent_contact_phone}
                                  </a>
                                ))}
                            </td>
                          )}
                          {isTeacher && (
                            <td className="py-3 px-4 text-xs text-slate-600 max-w-[180px] truncate">
                              {s.strengths || '—'}
                            </td>
                          )}
                          {isTeacher && (
                            <td className="py-3 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => openEditModal(s)}
                                className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>Sửa</span>
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      ) : (
        <ClassroomSeatMap
          students={students}
          isTeacher={isTeacher}
          onAssignSeat={handleAssignSeat}
          privacyMode={privacyMode}
          aliasMap={aliasMap}
        />
      )}

      {isTeacher && (
        <StudentFormModal
          isOpen={modalOpen}
          student={editingStudent}
          groups={groups}
          onClose={() => setModalOpen(false)}
          onSave={handleSaveStudent}
        />
      )}
    </div>
  )
}
