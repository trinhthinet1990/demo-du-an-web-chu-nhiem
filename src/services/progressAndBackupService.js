import { loadDemoDb } from '../lib/demoStore'

// Lấy danh sách học sinh gắn với tài khoản Học sinh hoặc Phụ huynh
export async function fetchMyLinkedStudents(classId, userId, role) {
  const db = loadDemoDb()
  const groupMap = Object.fromEntries(db.study_groups.map((g) => [g.id, g.name]))

  if (role === 'student') {
    return db.students
      .filter((s) => s.class_id === classId && s.user_id === userId)
      .map((s) => ({
        ...s,
        group_name: groupMap[s.group_id] || 'Chưa phân tổ',
        relationship: 'Bản thân',
      }))
  }

  if (role === 'parent') {
    const studentMap = Object.fromEntries(db.students.map((s) => [s.id, s]))
    return db.student_guardians
      .filter((g) => g.parent_user_id === userId)
      .map((g) => {
        const st = studentMap[g.student_id]
        if (!st || st.class_id !== classId) return null
        return {
          ...st,
          group_name: groupMap[st.group_id] || 'Chưa phân tổ',
          relationship: g.relationship,
        }
      })
      .filter(Boolean)
  }

  return []
}

// Lấy sự kiện nề nếp/thành tích ĐÃ DUYỆT của riêng 1 học sinh
export async function fetchStudentApprovedEvents(classId, weekId, studentId) {
  const db = loadDemoDb()
  const critMap = Object.fromEntries(db.conduct_criteria.map((c) => [c.id, c]))

  return db.conduct_events
    .filter(
      (e) =>
        e.class_id === classId &&
        e.week_id === weekId &&
        e.student_id === studentId &&
        (e.status === 'approved' || e.status === 'adjusted')
    )
    .sort((a, b) => {
      if (a.event_date !== b.event_date) return b.event_date.localeCompare(a.event_date)
      return new Date(b.created_at) - new Date(a.created_at)
    })
    .map((e) => {
      const cr = critMap[e.criterion_id]
      return {
        id: e.id,
        event_date: e.event_date,
        points_snapshot: e.points_snapshot,
        note: e.note,
        status: e.status,
        review_note: e.review_note,
        created_at: e.created_at,
        conduct_criteria: cr ? { name: cr.name, category: cr.category, type: cr.type } : null,
      }
    })
}

// 4 thẻ số liệu nhanh cho Dashboard GVCN
export async function fetchTeacherDashboardStats(classId) {
  const db = loadDemoDb()
  const studentCount = db.students.filter(
    (s) => s.class_id === classId && s.status === 'active'
  ).length
  const pendingConductCount = db.conduct_events.filter(
    (e) => e.class_id === classId && e.status === 'pending'
  ).length
  const activeAnnouncements = db.announcements
    .filter((a) => a.class_id === classId && a.status === 'active')
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))

  let latestAckCount = 0
  if (activeAnnouncements.length > 0) {
    latestAckCount = db.announcement_acknowledgements.filter(
      (ack) => ack.announcement_id === activeAnnouncements[0].id
    ).length
  }

  return {
    studentCount,
    pendingConductCount,
    activeAnnouncementCount: activeAnnouncements.length,
    latestAnnouncementTitle: activeAnnouncements[0]?.title || null,
    latestAckCount,
  }
}

// Nhật ký kiểm toán (GVCN)
export async function fetchAuditLogs(classId, limit = 80) {
  const db = loadDemoDb()
  const profileMap = Object.fromEntries(db.profiles.map((p) => [p.id, p]))

  return db.audit_logs
    .filter((l) => l.class_id === classId)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice(0, limit)
    .map((l) => {
      const actor = profileMap[l.actor_id]
      return {
        ...l,
        actor: actor ? { full_name: actor.full_name, email: actor.email } : null,
      }
    })
}

// Tải toàn bộ dữ liệu lớp để xuất bản sao lưu JSON / CSV định kỳ
export async function fetchFullClassBackupData(classId) {
  const db = loadDemoDb()
  const classInfo = db.classes.find((c) => c.id === classId) || null
  const announcements = db.announcements
    .filter((a) => a.class_id === classId)
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
  const annIds = new Set(announcements.map((a) => a.id))

  return {
    exported_at: new Date().toISOString(),
    schema_version: '1.0-demo',
    class_info: classInfo,
    study_groups: db.study_groups
      .filter((g) => g.class_id === classId)
      .sort((a, b) => a.sort_order - b.sort_order),
    students: db.students
      .filter((s) => s.class_id === classId)
      .sort((a, b) => a.student_code.localeCompare(b.student_code)),
    conduct_criteria: db.conduct_criteria
      .filter((c) => c.class_id === classId)
      .sort((a, b) => a.name.localeCompare(b.name)),
    conduct_weeks: db.conduct_weeks
      .filter((w) => w.class_id === classId)
      .sort((a, b) => a.week_number - b.week_number),
    conduct_events: db.conduct_events
      .filter((e) => e.class_id === classId)
      .sort((a, b) => new Date(a.created_at) - new Date(b.created_at)),
    announcements,
    announcement_acknowledgements: db.announcement_acknowledgements.filter((ack) =>
      annIds.has(ack.announcement_id)
    ),
    audit_logs: db.audit_logs
      .filter((l) => l.class_id === classId)
      .sort((a, b) => new Date(a.created_at) - new Date(b.created_at)),
  }
}
