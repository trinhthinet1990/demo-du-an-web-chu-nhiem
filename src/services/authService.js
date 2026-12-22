import {
  DEMO_CLASS_ID,
  DEMO_INVITE_CODE,
  DEMO_USER_IDS,
  appendAuditLog,
  buildDemoSession,
  clearDemoSession,
  generateDemoId,
  getCurrentDemoUserId,
  loadDemoDb,
  saveDemoDb,
  saveDemoSession,
} from '../lib/demoStore'

// Chuyển đổi thông báo lỗi sang tiếng Việt thân thiện
export function translateAuthError(error) {
  return error?.message || 'Đã có lỗi xảy ra. Vui lòng thử lại sau.'
}

// Ánh xạ nhanh các vai trò Demo 1-chạm
export const DEMO_ROLE_PRESETS = {
  teacher: {
    userId: DEMO_USER_IDS.TEACHER,
    preferredRole: 'homeroom_teacher',
    label: 'Giáo viên chủ nhiệm',
  },
  student_parent: {
    userId: DEMO_USER_IDS.STUDENT_PARENT,
    preferredRole: 'parent',
    label: 'Học sinh / Phụ huynh',
  },
  parent: {
    userId: DEMO_USER_IDS.STUDENT_PARENT,
    preferredRole: 'parent',
    label: 'Phụ huynh',
  },
  student: {
    userId: DEMO_USER_IDS.STUDENT_PARENT,
    preferredRole: 'student',
    label: 'Học sinh',
  },
  officer: {
    userId: DEMO_USER_IDS.OFFICER,
    preferredRole: 'class_officer',
    label: 'Ban cán sự lớp',
  },
  leader: {
    userId: DEMO_USER_IDS.LEADER,
    preferredRole: 'group_leader',
    label: 'Tổ trưởng Tổ 1',
  },
}

export async function signInAsDemoRole(roleKey = 'teacher') {
  const preset = DEMO_ROLE_PRESETS[roleKey] || DEMO_ROLE_PRESETS.teacher
  const db = loadDemoDb()
  // Đảm bảo membership tương ứng đang active khi chuyển vai trò nhanh trong chế độ Demo
  const targetMem = db.class_memberships.find(
    (m) => m.user_id === preset.userId && m.role === preset.preferredRole
  )
  if (targetMem && targetMem.status !== 'active') {
    targetMem.status = 'active'
    saveDemoDb(db)
  }
  saveDemoSession(preset.userId, preset.preferredRole)
  return buildDemoSession(preset.userId, db)
}

export async function signInWithInviteCode(code) {
  const clean = (code || '').trim().toUpperCase()
  if (!clean) {
    throw new Error('Vui lòng nhập mã mời để vào lớp Demo.')
  }

  const db = loadDemoDb()

  // Mã mời Demo chuẩn: luôn hợp lệ để ban giám khảo trải nghiệm
  if (clean === DEMO_INVITE_CODE) {
    const preset = DEMO_ROLE_PRESETS.student_parent
    const mem = db.class_memberships.find((m) => m.user_id === preset.userId)
    if (mem && mem.status !== 'active') {
      mem.status = 'active'
      saveDemoDb(db)
    }
    saveDemoSession(preset.userId, preset.preferredRole)
    return {
      session: buildDemoSession(preset.userId, db),
      class_name: db.classes[0]?.name || '11A5-DEMO',
      role: preset.preferredRole,
    }
  }

  // Hỗ trợ kiểm thử thêm mã mời 1 lần do GVCN tự tạo trong bản Demo
  const inv = db.invitation_codes.find((item) => item.code.toUpperCase() === clean)
  if (!inv) {
    throw new Error(`Mã mời "${clean}" không đúng. Vui lòng nhập mã hướng dẫn: ${DEMO_INVITE_CODE}.`)
  }
  if (inv.is_revoked) {
    throw new Error('Mã mời này đã bị thu hồi.')
  }
  if (inv.used_by && !inv.is_demo_reusable) {
    throw new Error('Mã mời này đã được sử dụng.')
  }
  if (new Date(inv.expires_at) < new Date()) {
    throw new Error('Mã mời này đã hết hạn.')
  }

  const roleKey =
    inv.role === 'class_officer'
      ? 'officer'
      : inv.role === 'group_leader'
      ? 'leader'
      : inv.role === 'student'
      ? 'student'
      : 'parent'
  const preset = DEMO_ROLE_PRESETS[roleKey]
  saveDemoSession(preset.userId, preset.preferredRole)
  return {
    session: buildDemoSession(preset.userId, db),
    class_name: db.classes.find((c) => c.id === inv.class_id)?.name || '11A5-DEMO',
    role: inv.role,
  }
}

// Giữ lại chữ ký hàm cũ để tương thích ngược (đã ngắt OAuth thật)
export async function signInWithGoogle() {
  return signInAsDemoRole('teacher')
}

export async function signInWithEmail() {
  throw new Error('Bản Demo đã ngắt đăng nhập Email/Google thật. Hãy dùng nút vào thử 1-chạm hoặc mã mời DEMO2027.')
}

export async function signOut() {
  clearDemoSession()
}

export async function fetchUserProfile(userId) {
  const db = loadDemoDb()
  return db.profiles.find((p) => p.id === userId) || null
}

export async function fetchActiveMemberships(userId) {
  const db = loadDemoDb()
  return db.class_memberships
    .filter((m) => m.user_id === userId && m.status === 'active')
    .map((m) => ({
      id: m.id,
      class_id: m.class_id,
      role: m.role,
      group_id: m.group_id,
      status: m.status,
      classes: db.classes.find((c) => c.id === m.class_id) || null,
      study_groups: m.group_id
        ? db.study_groups.find((g) => g.id === m.group_id) || null
        : null,
    }))
}

export async function redeemInviteCode(code) {
  const clean = (code || '').trim().toUpperCase()
  if (!clean) {
    throw new Error('Vui lòng nhập mã mời do GVCN cung cấp.')
  }

  const db = loadDemoDb()
  const currentUserId = getCurrentDemoUserId() || DEMO_USER_IDS.STUDENT_PARENT

  // Mã demo dùng lại nhiều lần: luôn thành công
  if (clean === DEMO_INVITE_CODE) {
    const cls = db.classes.find((c) => c.id === DEMO_CLASS_ID) || db.classes[0]
    let mem = db.class_memberships.find(
      (m) => m.class_id === cls.id && m.user_id === currentUserId
    )
    if (!mem) {
      mem = {
        id: generateDemoId('mem'),
        class_id: cls.id,
        user_id: currentUserId,
        role: 'parent',
        group_id: null,
        status: 'active',
        created_at: new Date().toISOString(),
      }
      db.class_memberships.push(mem)
      saveDemoDb(db)
    } else if (mem.status !== 'active') {
      mem.status = 'active'
      saveDemoDb(db)
    }
    return {
      class_id: cls.id,
      class_name: cls.name,
      role: mem.role,
    }
  }

  const inv = db.invitation_codes.find((item) => item.code.toUpperCase() === clean)
  if (!inv) {
    throw new Error(`Mã mời không hợp lệ. Vui lòng thử mã Demo: ${DEMO_INVITE_CODE}.`)
  }
  if (inv.is_revoked) {
    throw new Error('Mã mời này đã bị GVCN thu hồi.')
  }
  if (inv.used_by && !inv.is_demo_reusable) {
    throw new Error('Mã mời này đã được sử dụng.')
  }
  if (new Date(inv.expires_at) < new Date()) {
    throw new Error('Mã mời này đã hết hạn sử dụng.')
  }

  // Gán vai trò vào lớp
  const existingMem = db.class_memberships.find(
    (m) => m.class_id === inv.class_id && m.user_id === currentUserId && m.role === inv.role
  )
  if (existingMem) {
    existingMem.status = 'active'
    existingMem.group_id = inv.group_id || existingMem.group_id
  } else {
    db.class_memberships.push({
      id: generateDemoId('mem'),
      class_id: inv.class_id,
      user_id: currentUserId,
      role: inv.role,
      group_id: inv.group_id || null,
      status: 'active',
      created_at: new Date().toISOString(),
    })
  }

  if (inv.role === 'parent' && inv.student_id) {
    const existsGuard = db.student_guardians.some(
      (g) => g.student_id === inv.student_id && g.parent_user_id === currentUserId
    )
    if (!existsGuard) {
      db.student_guardians.push({
        id: generateDemoId('guard'),
        student_id: inv.student_id,
        parent_user_id: currentUserId,
        relationship: inv.relationship || 'Phụ huynh',
        verified_by: inv.created_by,
        verified_at: new Date().toISOString(),
      })
    }
  }

  if (!inv.is_demo_reusable) {
    inv.used_by = currentUserId
    inv.used_at = new Date().toISOString()
  }

  appendAuditLog(db, {
    classId: inv.class_id,
    actorId: currentUserId,
    action: 'REDEEM_INVITE',
    entityType: 'invitation_codes',
    entityId: inv.id,
    newData: { code: inv.code, role: inv.role },
    reason: 'Sử dụng mã mời tham gia lớp',
  })

  saveDemoDb(db)
  const cls = db.classes.find((c) => c.id === inv.class_id)
  return {
    class_id: inv.class_id,
    class_name: cls?.name || '11A5-DEMO',
    role: inv.role,
  }
}

// --- Dành riêng cho GVCN ---

export async function fetchClassGroupsAndStudents(classId) {
  const db = loadDemoDb()
  const groups = db.study_groups
    .filter((g) => g.class_id === classId)
    .sort((a, b) => a.sort_order - b.sort_order)
  const students = db.students
    .filter((s) => s.class_id === classId && s.status === 'active')
    .sort((a, b) => a.student_code.localeCompare(b.student_code))
    .map(({ id, student_code, full_name, group_id }) => ({
      id,
      student_code,
      full_name,
      group_id,
    }))
  return { groups, students }
}

function randomCodePart(len = 4) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let out = ''
  for (let i = 0; i < len; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)]
  }
  return out
}

export async function generateInviteCode({
  classId,
  role,
  groupId = null,
  studentId = null,
  relationship = null,
  expiresDays = 7,
}) {
  const db = loadDemoDb()
  const actorId = getCurrentDemoUserId() || DEMO_USER_IDS.TEACHER
  const code = `NTH-${randomCodePart(4)}-${randomCodePart(2)}`
  const expiresAt = new Date(Date.now() + (Number(expiresDays) || 7) * 86400000).toISOString()

  const newInvite = {
    id: generateDemoId('inv'),
    code,
    class_id: classId,
    role,
    group_id: groupId || null,
    student_id: studentId || null,
    relationship: relationship || null,
    expires_at: expiresAt,
    used_by: null,
    used_at: null,
    is_revoked: false,
    created_by: actorId,
    created_at: new Date().toISOString(),
  }

  db.invitation_codes.unshift(newInvite)
  appendAuditLog(db, {
    classId,
    actorId,
    action: 'CREATE_INVITE',
    entityType: 'invitation_codes',
    entityId: newInvite.id,
    newData: { code, role, group_id: groupId, student_id: studentId },
    reason: 'Tạo mã mời 1 lần mới (chế độ Demo)',
  })
  saveDemoDb(db)
  return code
}

export async function fetchClassInvitations(classId) {
  const db = loadDemoDb()
  return db.invitation_codes
    .filter((i) => i.class_id === classId)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .map((inv) => {
      const group = inv.group_id ? db.study_groups.find((g) => g.id === inv.group_id) : null
      const student = inv.student_id ? db.students.find((s) => s.id === inv.student_id) : null
      const usedProfile = inv.used_by ? db.profiles.find((p) => p.id === inv.used_by) : null
      return {
        ...inv,
        study_groups: group ? { name: group.name } : null,
        students: student ? { full_name: student.full_name, student_code: student.student_code } : null,
        used_profile: usedProfile ? { full_name: usedProfile.full_name, email: usedProfile.email } : null,
      }
    })
}

export async function revokeInvitation(inviteId) {
  const db = loadDemoDb()
  const inv = db.invitation_codes.find((i) => i.id === inviteId)
  if (!inv) return
  inv.is_revoked = true
  saveDemoDb(db)
}

export async function fetchClassMembers(classId) {
  const db = loadDemoDb()
  return db.class_memberships
    .filter((m) => m.class_id === classId)
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
    .map((m) => {
      const profile = db.profiles.find((p) => p.id === m.user_id)
      const group = m.group_id ? db.study_groups.find((g) => g.id === m.group_id) : null
      return {
        ...m,
        profiles: profile ? { full_name: profile.full_name, email: profile.email } : null,
        study_groups: group ? { name: group.name } : null,
      }
    })
}

export async function updateMemberStatus(membershipId, status) {
  const db = loadDemoDb()
  const mem = db.class_memberships.find((m) => m.id === membershipId)
  if (!mem) return
  const oldStatus = mem.status
  mem.status = status
  appendAuditLog(db, {
    classId: mem.class_id,
    actorId: getCurrentDemoUserId() || DEMO_USER_IDS.TEACHER,
    action: 'REVOKE_MEMBER',
    entityType: 'class_memberships',
    entityId: mem.id,
    oldData: { status: oldStatus },
    newData: { status },
    reason: status === 'revoked' ? 'Thu hồi quyền truy cập thành viên' : 'Khôi phục quyền truy cập',
  })
  saveDemoDb(db)
}
