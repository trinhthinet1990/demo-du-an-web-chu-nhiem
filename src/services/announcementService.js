import {
  DEMO_USER_IDS,
  generateDemoId,
  getCurrentDemoUserId,
  loadDemoDb,
  saveDemoDb,
} from '../lib/demoStore'

export async function fetchAnnouncementsWithMyAcks(classId, userId) {
  const db = loadDemoDb()
  const userMemberships = db.class_memberships.filter(
    (m) => m.class_id === classId && m.user_id === userId && m.status === 'active'
  )
  const isTeacher = userMemberships.some((m) => m.role === 'homeroom_teacher')
  const myRoles = new Set(userMemberships.map((m) => m.role))

  const ackMap = {}
  for (const ack of db.announcement_acknowledgements) {
    if (ack.user_id === userId && !ackMap[ack.announcement_id]) {
      ackMap[ack.announcement_id] = ack
    }
  }

  return db.announcements
    .filter((a) => {
      if (a.class_id !== classId) return false
      if (isTeacher) return true
      return (a.target_roles || []).some((r) => myRoles.has(r))
    })
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .map((a) => ({
      ...a,
      myAck: ackMap[a.id] || null,
    }))
}

export async function createAnnouncement(classId, userId, payload) {
  const cleanUrl = payload.attachment_url?.trim() || null
  if (cleanUrl && !/^https?:\/\//i.test(cleanUrl)) {
    throw new Error('Đường dẫn tệp đính kèm phải bắt đầu bằng http:// hoặc https://')
  }

  const db = loadDemoDb()
  const nowIso = new Date().toISOString()
  const newAnn = {
    id: generateDemoId('ann'),
    class_id: classId,
    title: payload.title.trim(),
    content: payload.content.trim(),
    category: payload.category,
    target_roles: payload.target_roles,
    due_at: payload.due_at ? new Date(payload.due_at).toISOString() : null,
    attachment_url: cleanUrl,
    status: 'active',
    created_by: userId || getCurrentDemoUserId() || DEMO_USER_IDS.TEACHER,
    created_at: nowIso,
    updated_at: nowIso,
  }

  db.announcements.unshift(newAnn)
  saveDemoDb(db)
  return newAnn
}

export async function updateAnnouncementStatus(announcementId, status) {
  const db = loadDemoDb()
  const ann = db.announcements.find((a) => a.id === announcementId)
  if (!ann) return
  ann.status = status
  ann.updated_at = new Date().toISOString()
  saveDemoDb(db)
}

export async function deleteAnnouncement(announcementId) {
  const db = loadDemoDb()
  db.announcements = db.announcements.filter((a) => a.id !== announcementId)
  db.announcement_acknowledgements = db.announcement_acknowledgements.filter(
    (ack) => ack.announcement_id !== announcementId
  )
  saveDemoDb(db)
}

// Chống trùng lặp an toàn khi bấm đúp nút xác nhận
export async function acknowledgeAnnouncement({ announcementId, userId, studentIds = [] }) {
  const db = loadDemoDb()
  const targets = studentIds.length > 0 ? studentIds : [null]
  let changed = false

  for (const sid of targets) {
    const exists = db.announcement_acknowledgements.some(
      (ack) =>
        ack.announcement_id === announcementId &&
        ack.user_id === userId &&
        (ack.student_id || null) === (sid || null)
    )
    if (!exists) {
      db.announcement_acknowledgements.push({
        id: generateDemoId('ack'),
        announcement_id: announcementId,
        user_id: userId,
        student_id: sid || null,
        acknowledged_at: new Date().toISOString(),
      })
      changed = true
    }
  }

  if (changed) saveDemoDb(db)
}

// Báo cáo đối soát Đã xác nhận / Chưa xác nhận dành cho GVCN
export async function fetchAnnouncementAckReport(classId, announcement) {
  const db = loadDemoDb()
  const acks = db.announcement_acknowledgements
    .filter((a) => a.announcement_id === announcement.id)
    .sort((a, b) => new Date(a.acknowledged_at) - new Date(b.acknowledged_at))

  const members = db.class_memberships.filter(
    (m) => m.class_id === classId && m.status === 'active'
  )
  const students = db.students.filter((s) => s.class_id === classId && s.status === 'active')
  const profileMap = Object.fromEntries(db.profiles.map((p) => [p.id, p]))

  const studentById = {}
  const studentByUserId = {}
  for (const s of students) {
    studentById[s.id] = s
    if (s.user_id) studentByUserId[s.user_id] = s
  }

  const childrenByParent = {}
  const childObjectsByParent = {}
  for (const g of db.student_guardians) {
    const st = studentById[g.student_id]
    if (!st) continue
    if (!childrenByParent[g.parent_user_id]) {
      childrenByParent[g.parent_user_id] = []
      childObjectsByParent[g.parent_user_id] = []
    }
    childrenByParent[g.parent_user_id].push(`${st.full_name} (${g.relationship})`)
    childObjectsByParent[g.parent_user_id].push({
      id: st.id,
      student_code: st.student_code,
      full_name: st.full_name,
      relationship: g.relationship,
    })
  }

  const ackByUser = {}
  for (const ack of acks) {
    if (!ackByUser[ack.user_id]) {
      ackByUser[ack.user_id] = ack
    }
  }

  const targetRoles = announcement.target_roles || []
  const uniqueTargets = new Map()

  for (const m of members) {
    if (m.role === 'homeroom_teacher') continue
    if (!targetRoles.includes(m.role)) continue
    if (!uniqueTargets.has(m.user_id)) {
      const profile = profileMap[m.user_id]
      const linkedInfo =
        m.role === 'parent'
          ? (childrenByParent[m.user_id] || []).join(', ')
          : studentByUserId[m.user_id]
          ? `${studentByUserId[m.user_id].student_code} – ${studentByUserId[m.user_id].full_name}`
          : ''

      const linkedStudents =
        m.role === 'parent'
          ? childObjectsByParent[m.user_id] || []
          : studentByUserId[m.user_id]
          ? [
              {
                id: studentByUserId[m.user_id].id,
                student_code: studentByUserId[m.user_id].student_code,
                full_name: studentByUserId[m.user_id].full_name,
                relationship: null,
              },
            ]
          : []

      uniqueTargets.set(m.user_id, {
        user_id: m.user_id,
        full_name: profile?.full_name || 'Chưa rõ tên',
        email: profile?.email || '',
        role: m.role,
        linkedInfo,
        linkedStudents,
      })
    }
  }

  const confirmed = []
  const unconfirmed = []

  for (const item of uniqueTargets.values()) {
    const ack = ackByUser[item.user_id]
    if (ack) {
      const onTime =
        !announcement.due_at || new Date(ack.acknowledged_at) <= new Date(announcement.due_at)
      confirmed.push({
        ...item,
        acknowledged_at: ack.acknowledged_at,
        onTime,
      })
    } else {
      unconfirmed.push(item)
    }
  }

  return {
    confirmed,
    unconfirmed,
    totalTargets: uniqueTargets.size,
    studentList: students,
  }
}
