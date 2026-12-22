import { useEffect, useState } from 'react'
import { ShieldCheck, X } from 'lucide-react'
import { toast } from 'sonner'

const EMPTY_FORM = {
  student_code: '',
  full_name: '',
  group_id: '',
  date_of_birth: '',
  gender: 'Nam',
  seat_row: '',
  seat_col: '',
  parent_contact_name: '',
  parent_contact_phone: '',
  strengths: '',
  status: 'active',
}

export default function StudentFormModal({
  isOpen,
  student,
  groups,
  onClose,
  onSave,
}) {
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    if (student) {
      setForm({
        student_code: student.student_code || '',
        full_name: student.full_name || '',
        group_id: student.group_id || '',
        date_of_birth: student.date_of_birth || '',
        gender: student.gender || 'Nam',
        seat_row: student.seat_row ?? '',
        seat_col: student.seat_col ?? '',
        parent_contact_name: student.parent_contact_name || '',
        parent_contact_phone: student.parent_contact_phone || '',
        strengths: student.strengths || '',
        status: student.status || 'active',
      })
    } else {
      setForm({
        ...EMPTY_FORM,
        group_id: groups[0]?.id || '',
      })
    }
  }, [isOpen, student, groups])

  if (!isOpen) return null

  function handleChange(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!form.student_code.trim() || !form.full_name.trim()) {
      toast.error('Vui lòng nhập đầy đủ Mã học sinh và Họ tên.')
      return
    }

    const rowNum = form.seat_row ? Number(form.seat_row) : null
    const colNum = form.seat_col ? Number(form.seat_col) : null
    if ((rowNum && !colNum) || (!rowNum && colNum)) {
      toast.error('Vui lòng nhập đủ cả Hàng bàn và Cột ghế (hoặc để trống cả hai).')
      return
    }

    setSaving(true)
    try {
      await onSave(form)
      onClose()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl max-h-[92vh] flex flex-col overflow-hidden shadow-xl">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="font-bold text-base text-slate-900">
            {student ? 'Cập nhật hồ sơ học sinh' : 'Thêm học sinh mới'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Mã học sinh <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={form.student_code}
                onChange={(e) => handleChange('student_code', e.target.value.toUpperCase())}
                placeholder="VD: 11A5-01"
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 text-sm uppercase font-mono"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tổ học tập
              </label>
              <select
                value={form.group_id}
                onChange={(e) => handleChange('group_id', e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              >
                <option value="">-- Chưa phân tổ --</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Họ và tên học sinh <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={form.full_name}
                onChange={(e) => handleChange('full_name', e.target.value)}
                placeholder="VD: Nguyễn Minh An"
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 text-sm"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Ngày sinh
              </label>
              <input
                type="date"
                value={form.date_of_birth}
                onChange={(e) => handleChange('date_of_birth', e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Giới tính
              </label>
              <select
                value={form.gender}
                onChange={(e) => handleChange('gender', e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              >
                <option value="Nam">Nam</option>
                <option value="Nữ">Nữ</option>
                <option value="Khác">Khác</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Hàng bàn (1–6)
              </label>
              <input
                type="number"
                min="1"
                max="10"
                value={form.seat_row}
                onChange={(e) => handleChange('seat_row', e.target.value)}
                placeholder="VD: 1"
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Cột ghế (1–8)
              </label>
              <input
                type="number"
                min="1"
                max="12"
                value={form.seat_col}
                onChange={(e) => handleChange('seat_col', e.target.value)}
                placeholder="VD: 1"
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Họ tên phụ huynh liên hệ
              </label>
              <input
                type="text"
                value={form.parent_contact_name}
                onChange={(e) => handleChange('parent_contact_name', e.target.value)}
                placeholder="VD: Chị Trần Thị Hoa"
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Số điện thoại phụ huynh
              </label>
              <input
                type="tel"
                value={form.parent_contact_phone}
                onChange={(e) => handleChange('parent_contact_phone', e.target.value)}
                placeholder="09xxxxxxxx"
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Sở trường phục vụ hoạt động lớp (tùy chọn)
              </label>
              <input
                type="text"
                value={form.strengths}
                onChange={(e) => handleChange('strengths', e.target.value)}
                placeholder="VD: Văn nghệ, Tin học, dẫn chương trình..."
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            {student && (
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Trạng thái theo dõi
                </label>
                <select
                  value={form.status}
                  onChange={(e) => handleChange('status', e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                >
                  <option value="active">Đang học tại lớp</option>
                  <option value="transferred">Đã chuyển lớp / chuyển trường</option>
                </select>
              </div>
            )}
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2 text-xs text-slate-600">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>
              Nguyên tắc bảo vệ dữ liệu: chỉ lưu thông tin cơ bản phục vụ chủ nhiệm; không nhập thông tin bệnh án hay hoàn cảnh gia đình nhạy cảm.
            </span>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
            >
              {saving ? 'Đang lưu...' : student ? 'Lưu thay đổi' : 'Thêm học sinh'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
