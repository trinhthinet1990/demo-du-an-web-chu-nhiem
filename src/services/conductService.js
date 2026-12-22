import {
  DEMO_USER_IDS,
  appendAuditLog,
  computeWeeklyGroupScores,
  computeWeeklyStudentScores,
  generateDemoId,
  getCurrentDemoUserId,
  loadDemoDb,
  saveDemoDb,
} from '../lib/demoStore'

// --- 1. TIÊU CHÍ THI ĐUA ---

export async function fetchCriteria(classId, { activeOnly = false } = {}) {
  const db = loadDemoDb()
  return db.conduct_criteria
    .filter((c) => c.class_id === classId && (!activeOnly || c.is_active))
    .sort((a, b) => {
      if (a.type !== b.type) return a.type.localeCompare(b.type)
      if (a.category !== b.category) return a.category.localeCompare(b.category)
      return a.name.localeCompare(b.name)
    })
}

export async function createCriterion(classId, payload) {
  const db = loadDemoDb()
  const absPoints = Math.abs(Number(payload.default_points) || 1)
  const signedPoints = payload.type === 'penalty' ? -absPoints : absPoints

  const newCrit = {
    id: generateDemoId('crit'),
    class_id: classId,
    name: payload.name.trim(),
    category: payload.category.trim(),
    type: payload.type,
    default_points: signedPoints,
    applies_to: 'student',
    is_active: true,
    created_at: new Date().toISOString(),
  }

  db.conduct_criteria.push(newCrit)
  saveDemoDb(db)
  return newCrit
}

export async function updateCriterion(criterionId, payload) {
  const db = loadDemoDb()
  const crit = db.conduct_criteria.find((c) => c.id === criterionId)
  if (!crit) throw new Error('Không tìm thấy tiêu chí thi đua.')

  const absPoints = Math.abs(Number(payload.default_points) || 1)
  const signedPoints = payload.type === 'penalty' ? -absPoints : absPoints

  // Giữ nguyên points_snapshot của các sự kiện cũ (đúng đặc tả DATABASE_RLS.md)
  Object.assign(crit, {
    name: payload.name.trim(),
    category: payload.category.trim(),
    type: payload.type,
    default_points: signedPoints,
    is_active: payload.is_active,
  })

  saveDemoDb(db)
  return crit
}

export async function toggleCriterionActive(criterionId, isActive) {
  const db = loadDemoDb()
  const crit = db.conduct_criteria.find((c) => c.id === criterionId)
  if (!crit) return
  crit.is_active = isActive
  saveDemoDb(db)
}

// --- 2. KỲ TUẦN THI ĐUA ---

export async function fetchConductWeeks(classId) {
  const db = loadDemoDb()
  return db.conduct_weeks
    .filter((w) => w.class_id === classId)
    .sort((a, b) => b.week_number - a.week_number)
}

export async function createConductWeek(classId, { week_number, start_date, end_date }) {
  const db = loadDemoDb()
  const num = Number(week_number)
  const duplicate = db.conduct_weeks.some((w) => w.class_id === classId && w.week_number === num)
  if (duplicate) {
    throw new Error(`Tuần ${num} đã tồn tại. Vui lòng chọn số tuần khác.`)
  }
  if (end_date < start_date) {
    throw new Error('Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu.')
  }

  const newWeek = {
    id: generateDemoId('week'),
    class_id: classId,
    week_number: num,
    start_date,
    end_date,
    status: 'open',
    locked_by: null,
    locked_at: null,
    created_at: new Date().toISOString(),
  }

  db.conduct_weeks.push(newWeek)
  saveDemoDb(db)
  return newWeek
}

export async function lockConductWeek(weekId) {
  const db = loadDemoDb()
  const week = db.conduct_weeks.find((w) => w.id === weekId)
  if (!week) throw new Error('Không tìm thấy tuần thi đua.')

  const actorId = getCurrentDemoUserId() || DEMO_USER_IDS.TEACHER
  week.status = 'locked'
  week.locked_by = actorId
  week.locked_at = new Date().toISOString()

  appendAuditLog(db, {
    classId: week.class_id,
    actorId,
    action: 'LOCK_WEEK',
    entityType: 'conduct_weeks',
    entityId: week.id,
    oldData: { status: 'open' },
    newData: { status: 'locked' },
    reason: `Chốt khóa Tuần ${week.week_number}`,
  })
  saveDemoDb(db)
}

// --- 3. SỰ KIỆN NỀ NẾP & THI ĐUA ---

export async function fetchConductEvents(classId, weekId) {
  const db = loadDemoDb()
  const critMap = Object.fromEntries(db.conduct_criteria.map((c) => [c.id, c]))
  const profileMap = Object.fromEntries(db.profiles.map((p) => [p.id, p]))

  return db.conduct_events
    .filter((e) => e.class_id === classId && e.week_id === weekId)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .map((e) => {
      const cr = critMap[e.criterion_id]
      const creator = profileMap[e.created_by]
      return {
        ...e,
        conduct_criteria: cr
          ? { id: cr.id, name: cr.name, category: cr.category, type: cr.type }
          : null,
        creator: creator ? { full_name: creator.full_name } : null,
      }
    })
}

export async function createConductEvent({
  classId,
  weekId,
  studentId,
  criterionId,
  pointsSnapshot,
  eventDate,
  note,
  createdBy,
  isTeacher,
}) {
  const db = loadDemoDb()
  const week = db.conduct_weeks.find((w) => w.id === weekId)
  if (!week) throw new Error('Không tìm thấy tuần thi đua.')
  if (week.status === 'locked' && !isTeacher) {
    throw new Error('Tuần thi đua đã bị khóa. Không thể ghi nhận thêm sự kiện.')
  }

  const student = db.students.find((s) => s.id === studentId)
  if (!student) throw new Error('Không tìm thấy học sinh.')

  const nowIso = new Date().toISOString()
  const newEv = {
    id: generateDemoId('ev'),
    class_id: classId,
    week_id: weekId,
    student_id: studentId,
    group_id: student.group_id,
    criterion_id: criterionId,
    event_date: eventDate,
    points_snapshot: Number(pointsSnapshot),
    note: note?.trim() || null,
    status: isTeacher ? 'approved' : 'pending',
    created_by: createdBy || getCurrentDemoUserId() || DEMO_USER_IDS.TEACHER,
    reviewed_by: isTeacher ? createdBy || DEMO_USER_IDS.TEACHER : null,
    reviewed_at: isTeacher ? nowIso : null,
    review_note: null,
    created_at: nowIso,
  }

  db.conduct_events.unshift(newEv)
  saveDemoDb(db)
  return newEv
}

export async function deletePendingConductEvent(eventId) {
  const db = loadDemoDb()
  const idx = db.conduct_events.findIndex((e) => e.id === eventId)
  if (idx === -1) return
  const ev = db.conduct_events[idx]
  if (ev.status !== 'pending') {
    throw new Error('Chỉ được xóa sự kiện đang ở trạng thái chờ duyệt.')
  }
  const week = db.conduct_weeks.find((w) => w.id === ev.week_id)
  if (week?.status === 'locked') {
    throw new Error('Tuần thi đua đã bị khóa, không thể xóa bản ghi.')
  }
  db.conduct_events.splice(idx, 1)
  saveDemoDb(db)
}

export async function reviewConductEvent(eventId, status, reviewNote = '') {
  const db = loadDemoDb()
  const ev = db.conduct_events.find((e) => e.id === eventId)
  if (!ev) throw new Error('Không tìm thấy sự kiện cần duyệt.')

  const actorId = getCurrentDemoUserId() || DEMO_USER_IDS.TEACHER
  const oldStatus = ev.status
  ev.status = status
  ev.reviewed_by = actorId
  ev.reviewed_at = new Date().toISOString()
  ev.review_note = reviewNote?.trim() || null

  appendAuditLog(db, {
    classId: ev.class_id,
    actorId,
    action: status === 'approved' ? 'APPROVE_EVENT' : 'REJECT_EVENT',
    entityType: 'conduct_events',
    entityId: ev.id,
    oldData: { status: oldStatus, points_snapshot: ev.points_snapshot },
    newData: { status, points_snapshot: ev.points_snapshot },
    reason: ev.review_note || (status === 'approved' ? 'Duyệt sự kiện thi đua' : 'Từ chối sự kiện'),
  })

  saveDemoDb(db)
}

export async function adjustConductEvent(eventId, newPoints, reason) {
  if (!reason?.trim()) {
    throw new Error('Bắt buộc nhập lý do điều chỉnh để lưu Nhật ký kiểm toán.')
  }
  const db = loadDemoDb()
  const ev = db.conduct_events.find((e) => e.id === eventId)
  if (!ev) throw new Error('Không tìm thấy sự kiện.')

  const actorId = getCurrentDemoUserId() || DEMO_USER_IDS.TEACHER
  const oldPoints = ev.points_snapshot
  const oldStatus = ev.status
  ev.points_snapshot = Number(newPoints)
  ev.status = 'adjusted'
  ev.reviewed_by = actorId
  ev.reviewed_at = new Date().toISOString()
  ev.review_note = reason.trim()

  appendAuditLog(db, {
    classId: ev.class_id,
    actorId,
    action: 'ADJUST_AFTER_LOCK',
    entityType: 'conduct_events',
    entityId: ev.id,
    oldData: { status: oldStatus, points_snapshot: oldPoints },
    newData: { status: 'adjusted', points_snapshot: ev.points_snapshot },
    reason: reason.trim(),
  })

  saveDemoDb(db)
}

// --- 4. BẢNG ĐIỂM TỔNG HỢP ĐỘNG ---

export async function fetchWeeklyGroupScores(classId, weekId) {
  const db = loadDemoDb()
  return computeWeeklyGroupScores(db, classId, weekId)
}

export async function fetchWeeklyStudentScores(classId, weekId) {
  const db = loadDemoDb()
  const viewerId = getCurrentDemoUserId()
  return computeWeeklyStudentScores(db, classId, weekId, viewerId)
}
