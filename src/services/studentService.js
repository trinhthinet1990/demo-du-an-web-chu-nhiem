import { generateDemoId, getCurrentDemoUserId, loadDemoDb, saveDemoDb } from '../lib/demoStore'

export async function fetchStudyGroups(classId) {
  const db = loadDemoDb()
  return db.study_groups
    .filter((g) => g.class_id === classId)
    .sort((a, b) => a.sort_order - b.sort_order)
    .map(({ id, name, sort_order }) => ({ id, name, sort_order }))
}

// Tự động lọc trường riêng tư (SĐT phụ huynh) và phạm vi tổ theo vai trò
export async function fetchStudentsByRole(classId, role) {
  const db = loadDemoDb()
  const groupMap = Object.fromEntries(db.study_groups.map((g) => [g.id, g]))

  let rows = db.students
    .filter((s) => s.class_id === classId)
    .sort((a, b) => a.student_code.localeCompare(b.student_code))

  if (role === 'homeroom_teacher') {
    return rows.map((s) => {
      const grp = s.group_id ? groupMap[s.group_id] : null
      return {
        ...s,
        study_groups: grp ? { id: grp.id, name: grp.name, sort_order: grp.sort_order } : null,
        group_name: grp?.name || 'Chưa phân tổ',
      }
    })
  }

  // Ban cán sự / Tổ trưởng: chỉ xem thông tin cơ bản, ẩn SĐT phụ huynh
  if (role === 'group_leader') {
    const userId = getCurrentDemoUserId()
    const mem = db.class_memberships.find(
      (m) => m.class_id === classId && m.user_id === userId && m.role === 'group_leader' && m.status === 'active'
    )
    if (mem?.group_id) {
      rows = rows.filter((s) => s.group_id === mem.group_id)
    }
  }

  return rows
    .filter((s) => s.status === 'active')
    .map((s) => {
      const grp = s.group_id ? groupMap[s.group_id] : null
      return {
        id: s.id,
        class_id: s.class_id,
        group_id: s.group_id,
        student_code: s.student_code,
        full_name: s.full_name,
        seat_row: s.seat_row,
        seat_col: s.seat_col,
        status: s.status,
        group_name: grp?.name || 'Chưa phân tổ',
      }
    })
}

export async function createStudent(classId, payload) {
  const db = loadDemoDb()
  const code = payload.student_code.trim().toUpperCase()
  const duplicate = db.students.some(
    (s) => s.class_id === classId && s.student_code.toUpperCase() === code
  )
  if (duplicate) {
    throw new Error('Mã học sinh này đã tồn tại trong lớp. Vui lòng nhập mã khác.')
  }

  const newStudent = {
    id: generateDemoId('student'),
    class_id: classId,
    student_code: code,
    full_name: payload.full_name.trim(),
    group_id: payload.group_id || null,
    date_of_birth: payload.date_of_birth || null,
    gender: payload.gender || null,
    seat_row: payload.seat_row ? Number(payload.seat_row) : null,
    seat_col: payload.seat_col ? Number(payload.seat_col) : null,
    parent_contact_name: payload.parent_contact_name?.trim() || null,
    parent_contact_phone: payload.parent_contact_phone?.trim() || null,
    strengths: payload.strengths?.trim() || null,
    user_id: null,
    status: 'active',
    created_at: new Date().toISOString(),
  }

  db.students.push(newStudent)
  saveDemoDb(db)
  return newStudent
}

export async function updateStudent(studentId, payload) {
  const db = loadDemoDb()
  const target = db.students.find((s) => s.id === studentId)
  if (!target) {
    throw new Error('Không tìm thấy hồ sơ học sinh.')
  }

  const code = payload.student_code.trim().toUpperCase()
  const duplicate = db.students.some(
    (s) => s.id !== studentId && s.class_id === target.class_id && s.student_code.toUpperCase() === code
  )
  if (duplicate) {
    throw new Error('Mã học sinh này đã tồn tại trong lớp. Vui lòng nhập mã khác.')
  }

  Object.assign(target, {
    student_code: code,
    full_name: payload.full_name.trim(),
    group_id: payload.group_id || null,
    date_of_birth: payload.date_of_birth || null,
    gender: payload.gender || null,
    seat_row: payload.seat_row ? Number(payload.seat_row) : null,
    seat_col: payload.seat_col ? Number(payload.seat_col) : null,
    parent_contact_name: payload.parent_contact_name?.trim() || null,
    parent_contact_phone: payload.parent_contact_phone?.trim() || null,
    strengths: payload.strengths?.trim() || null,
    status: payload.status || 'active',
  })

  saveDemoDb(db)
  return target
}

export async function updateStudentSeat(studentId, seatRow, seatCol) {
  const db = loadDemoDb()
  const target = db.students.find((s) => s.id === studentId)
  if (!target) return
  target.seat_row = seatRow ? Number(seatRow) : null
  target.seat_col = seatCol ? Number(seatCol) : null
  saveDemoDb(db)
}
