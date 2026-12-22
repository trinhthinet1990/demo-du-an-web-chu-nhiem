import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Calendar, Lock, Plus, Power, SlidersHorizontal } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '../context/AuthContext'
import {
  createConductWeek,
  createCriterion,
  fetchConductWeeks,
  fetchCriteria,
  lockConductWeek,
  toggleCriterionActive,
  updateCriterion,
} from '../services/conductService'

const CATEGORIES = ['Chuyên cần', 'Nề nếp', 'Học tập', 'Hoạt động']

function getDefaultWeekDates() {
  const today = new Date()
  const day = today.getDay() // 0 = CN, 1 = T2
  const diffToMonday = day === 0 ? -6 : 1 - day
  const monday = new Date(today)
  monday.setDate(today.getDate() + diffToMonday)
  const saturday = new Date(monday)
  saturday.setDate(monday.getDate() + 5)
  return {
    start: monday.toISOString().slice(0, 10),
    end: saturday.toISOString().slice(0, 10),
  }
}

export default function ConductSettingsPage() {
  const { activeClass } = useAuth()
  const [tab, setTab] = useState('criteria')
  const [loading, setLoading] = useState(true)
  const [criteria, setCriteria] = useState([])
  const [weeks, setWeeks] = useState([])

  // Form tiêu chí
  const [editingCriterion, setEditingCriterion] = useState(null)
  const [cName, setCName] = useState('')
  const [cCategory, setCCategory] = useState('Nề nếp')
  const [cType, setCType] = useState('bonus')
  const [cPoints, setCPoints] = useState(2)
  const [savingCriterion, setSavingCriterion] = useState(false)

  // Form tuần học mới
  const defaultDates = getDefaultWeekDates()
  const [weekNumber, setWeekNumber] = useState(1)
  const [startDate, setStartDate] = useState(defaultDates.start)
  const [endDate, setEndDate] = useState(defaultDates.end)
  const [savingWeek, setSavingWeek] = useState(false)

  const loadAll = useCallback(async () => {
    if (!activeClass?.id) return
    setLoading(true)
    try {
      const [cData, wData] = await Promise.all([
        fetchCriteria(activeClass.id),
        fetchConductWeeks(activeClass.id),
      ])
      setCriteria(cData)
      setWeeks(wData)
      const nextNum = wData.length > 0 ? Math.max(...wData.map((w) => w.week_number)) + 1 : 1
      setWeekNumber(nextNum)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setLoading(false)
    }
  }, [activeClass?.id])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  function resetCriterionForm() {
    setEditingCriterion(null)
    setCName('')
    setCCategory('Nề nếp')
    setCType('bonus')
    setCPoints(2)
  }

  function startEditCriterion(item) {
    setEditingCriterion(item)
    setCName(item.name)
    setCCategory(item.category)
    setCType(item.type)
    setCPoints(Math.abs(item.default_points))
  }

  async function handleSaveCriterion(e) {
    e.preventDefault()
    if (!cName.trim() || Number(cPoints) <= 0) {
      toast.error('Vui lòng nhập tên tiêu chí và số điểm lớn hơn 0.')
      return
    }

    setSavingCriterion(true)
    try {
      if (editingCriterion) {
        await updateCriterion(editingCriterion.id, {
          name: cName,
          category: cCategory,
          type: cType,
          default_points: Number(cPoints),
          is_active: editingCriterion.is_active,
        })
        toast.success('Đã cập nhật tiêu chí (không làm lệch điểm các sự kiện cũ).')
      } else {
        await createCriterion(activeClass.id, {
          name: cName,
          category: cCategory,
          type: cType,
          default_points: Number(cPoints),
        })
        toast.success('Đã thêm tiêu chí thi đua mới.')
      }
      resetCriterionForm()
      await loadAll()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSavingCriterion(false)
    }
  }

  async function handleToggleActive(item) {
    try {
      await toggleCriterionActive(item.id, !item.is_active)
      toast.success(item.is_active ? 'Đã tạm ẩn tiêu chí.' : 'Đã kích hoạt lại tiêu chí.')
      await loadAll()
    } catch (err) {
      toast.error(err.message)
    }
  }

  async function handleCreateWeek(e) {
    e.preventDefault()
    if (endDate < startDate) {
      toast.error('Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu.')
      return
    }
    setSavingWeek(true)
    try {
      await createConductWeek(activeClass.id, {
        week_number: weekNumber,
        start_date: startDate,
        end_date: endDate,
      })
      toast.success(`Đã mở Tuần ${weekNumber}.`)
      await loadAll()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSavingWeek(false)
    }
  }

  async function handleLockWeek(week) {
    const ok = window.confirm(
      `Xác nhận CHỐT KHÓA Tuần ${week.week_number}?\nSau khi chốt, Ban cán sự không thể thêm hoặc sửa sự kiện trong tuần này.`
    )
    if (!ok) return

    try {
      await lockConductWeek(week.id)
      toast.success(`Đã chốt khóa Tuần ${week.week_number}.`)
      await loadAll()
    } catch (err) {
      toast.error(err.message)
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <Link
            to="/conduct/review"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:underline mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Quay lại Kiểm duyệt & Tổng hợp thi đua</span>
          </Link>
          <h1 className="text-xl font-bold text-slate-900">
            Cấu hình Tiêu chí & Kỳ tuần
          </h1>
        </div>
      </div>

      <div className="flex gap-2 bg-slate-200/70 p-1 rounded-xl w-full sm:w-fit">
        <button
          type="button"
          onClick={() => setTab('criteria')}
          className={`flex-1 sm:flex-initial min-h-[40px] px-4 py-2 rounded-lg text-sm font-medium flex items-center justify-center gap-2 ${
            tab === 'criteria' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4" />
          <span>Tiêu chí ({criteria.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('weeks')}
          className={`flex-1 sm:flex-initial min-h-[40px] px-4 py-2 rounded-lg text-sm font-medium flex items-center justify-center gap-2 ${
            tab === 'weeks' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>Kỳ tuần ({weeks.length})</span>
        </button>
      </div>

      {tab === 'criteria' ? (
        <div className="space-y-5">
          <form
            onSubmit={handleSaveCriterion}
            className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-slate-900 text-sm md:text-base">
                {editingCriterion ? 'Chỉnh sửa tiêu chí' : 'Thêm tiêu chí thi đua mới'}
              </h2>
              {editingCriterion && (
                <button
                  type="button"
                  onClick={resetCriterionForm}
                  className="text-xs text-slate-500 hover:text-slate-800 underline"
                >
                  Hủy chỉnh sửa
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tên tiêu chí
                </label>
                <input
                  type="text"
                  value={cName}
                  onChange={(e) => setCName(e.target.value)}
                  placeholder="VD: Hỗ trợ bạn tiến bộ trong học tập"
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nhóm tiêu chí
                </label>
                <select
                  value={cCategory}
                  onChange={(e) => setCCategory(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Loại & Mức điểm
                </label>
                <div className="flex gap-2">
                  <select
                    value={cType}
                    onChange={(e) => setCType(e.target.value)}
                    className="flex-1 min-h-[42px] px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                  >
                    <option value="bonus">Cộng (+)</option>
                    <option value="penalty">Trừ (-)</option>
                  </select>
                  <input
                    type="number"
                    min="1"
                    max="50"
                    value={cPoints}
                    onChange={(e) => setCPoints(e.target.value)}
                    className="w-20 min-h-[42px] px-2.5 py-2 rounded-xl border border-slate-300 text-sm text-center font-semibold"
                    required
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 flex-wrap">
              <p className="text-xs text-slate-500">
                Việc sửa điểm mặc định chỉ áp dụng cho sự kiện ghi mới, không làm thay đổi lịch sử các tuần trước.
              </p>
              <button
                type="submit"
                disabled={savingCriterion}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{savingCriterion ? 'Đang lưu...' : editingCriterion ? 'Lưu thay đổi' : 'Thêm tiêu chí'}</span>
              </button>
            </div>
          </form>

          <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
            {loading ? (
              <div className="p-6 text-center text-sm text-slate-500">Đang tải danh mục tiêu chí...</div>
            ) : (
              criteria.map((item) => (
                <div
                  key={item.id}
                  className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    !item.is_active ? 'opacity-60 bg-slate-50' : ''
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`text-xs font-bold px-2 py-0.5 rounded-md ${
                          item.type === 'bonus'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {item.default_points > 0 ? `+${item.default_points}đ` : `${item.default_points}đ`}
                      </span>
                      <span className="font-medium text-sm text-slate-900">{item.name}</span>
                    </div>
                    <div className="text-xs text-slate-500">
                      Nhóm: {item.category} • {item.is_active ? 'Đang áp dụng' : 'Đang tạm ẩn'}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEditCriterion(item)}
                      className="text-xs font-medium px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700"
                    >
                      Sửa
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleActive(item)}
                      className="inline-flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700"
                    >
                      <Power className="w-3.5 h-3.5" />
                      <span>{item.is_active ? 'Tạm ẩn' : 'Bật lại'}</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <form
            onSubmit={handleCreateWeek}
            className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
          >
            <h2 className="font-semibold text-slate-900 text-sm md:text-base">
              Mở kỳ thi đua tuần mới
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tuần số
                </label>
                <input
                  type="number"
                  min="1"
                  max="52"
                  value={weekNumber}
                  onChange={(e) => setWeekNumber(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Từ ngày (Thứ Hai)
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Đến ngày (Thứ Bảy)
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingWeek}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{savingWeek ? 'Đang tạo tuần...' : 'Mở tuần mới'}</span>
            </button>
          </form>

          <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
            {weeks.map((w) => (
              <div key={w.id} className="p-4 flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-slate-900">Tuần {w.week_number}</span>
                    <span
                      className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
                        w.status === 'open'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {w.status === 'open' ? 'Đang mở' : 'Đã chốt khóa'}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {w.start_date} → {w.end_date}
                  </div>
                </div>

                {w.status === 'open' && (
                  <button
                    type="button"
                    onClick={() => handleLockWeek(w)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white cursor-pointer"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Chốt khóa tuần</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
