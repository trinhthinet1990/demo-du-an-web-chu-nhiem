/**
 * Kho dữ liệu giả lập thuần Frontend lưu trên localStorage (chế độ Demo SKKN).
 * Hoàn toàn không kết nối Supabase hay Google OAuth thật.
 */

export const DEMO_STORAGE_KEY = 'nth_11a5_demo_db_v2'
export const DEMO_SESSION_KEY = 'nth_11a5_demo_session_v2'
export const DEMO_INVITE_CODE = 'DEMO2027'

export const DEMO_USER_IDS = {
  TEACHER: 'demo-user-teacher',
  OFFICER: 'demo-user-officer',
  LEADER: 'demo-user-leader',
  STUDENT_PARENT: 'demo-user-student-parent',
  STUDENT_ONLY: 'demo-user-student-2',
  PARENT_ONLY: 'demo-user-parent-2',
}

export const DEMO_CLASS_ID = 'demo-class-11a5'

// Tập người nghe sự kiện đổi phiên đăng nhập / reset dữ liệu
const authListeners = new Set()

export function subscribeDemoAuth(callback) {
  authListeners.add(callback)
  return () => authListeners.delete(callback)
}

export function notifyDemoAuthChange(event = 'SESSION_CHANGE') {
  const session = loadDemoSession()
  for (const cb of authListeners) {
    try {
      cb(event, session)
    } catch (err) {
      console.error('Lỗi callback demo auth:', err)
    }
  }
}

export function generateDemoId(prefix = 'id') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

function toIsoDate(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function addDays(base, deltaDays) {
  const d = new Date(base)
  d.setDate(d.getDate() + deltaDays)
  return d
}

function getMondayOfWeek(baseDate) {
  const d = new Date(baseDate)
  const day = d.getDay() // 0 = CN, 1 = T2 ...
  const diff = day === 0 ? -6 : 1 - day
  d.setDate(d.getDate() + diff)
  d.setHours(0, 0, 0, 0)
  return d
}

export function createInitialDemoDb() {
  const now = new Date()
  const thisMonday = getMondayOfWeek(now)
  const lastMonday = addDays(thisMonday, -7)
  const week1Start = toIsoDate(lastMonday)
  const week1End = toIsoDate(addDays(lastMonday, 5))
  const week2Start = toIsoDate(thisMonday)
  const week2End = toIsoDate(addDays(thisMonday, 5))

  const ho = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Vũ', 'Đặng', 'Bùi', 'Đỗ', 'Ngô']
  const demNam = ['Minh', 'Quang', 'Đức', 'Gia', 'Bảo', 'Tuấn', 'Hoàng', 'Anh']
  const demNu = ['Thị', 'Ngọc', 'Phương', 'Khánh', 'Thùy', 'Hồng', 'Thanh', 'Mai']
  const tenNam = ['An', 'Bình', 'Cường', 'Dũng', 'Huy', 'Khôi', 'Long', 'Nam', 'Phúc', 'Sơn']
  const tenNu = ['Anh', 'Chi', 'Hà', 'Hương', 'Lan', 'Linh', 'My', 'Ngân', 'Trang', 'Vy']

  const groups = [1, 2, 3, 4].map((i) => ({
    id: `demo-group-${i}`,
    class_id: DEMO_CLASS_ID,
    name: `Tổ ${i}`,
    sort_order: i,
    created_at: new Date(lastMonday.getTime() - 10 * 86400000).toISOString(),
  }))

  const strengthsList = [
    'Văn nghệ, thuyết trình',
    'Tin học, Toán',
    'Thể thao, đoàn đội',
    'Tiếng Anh, hỗ trợ bạn học',
  ]

  // 40 học sinh giả lập đồng bộ với supabase/seed_mock_data.sql
  const students = []
  for (let i = 1; i <= 40; i += 1) {
    const groupIdx = Math.floor((i - 1) / 10) + 1
    const seatRow = Math.floor(((i - 1) % 10) / 2) + 1
    const seatCol = (groupIdx - 1) * 2 + ((i - 1) % 2) + 1
    const isMale = i % 2 === 1
    const fullName = isMale
      ? `${ho[(i - 1) % 10]} ${demNam[(i - 1) % 8]} ${tenNam[(i - 1) % 10]}`
      : `${ho[(i + 2) % 10]} ${demNu[(i - 1) % 8]} ${tenNu[(i - 1) % 10]}`

    const dob = addDays(new Date(2010, 0, 1), (i * 9) % 360)
    const studentCode = `DEMO-${String(i).padStart(2, '0')}`
    const linkedUserId =
      i === 1
        ? DEMO_USER_IDS.STUDENT_PARENT
        : i === 2
        ? DEMO_USER_IDS.STUDENT_ONLY
        : i === 3
        ? DEMO_USER_IDS.OFFICER
        : i === 5
        ? DEMO_USER_IDS.LEADER
        : null

    students.push({
      id: `demo-student-${String(i).padStart(2, '0')}`,
      class_id: DEMO_CLASS_ID,
      group_id: `demo-group-${groupIdx}`,
      student_code: studentCode,
      full_name: fullName,
      date_of_birth: toIsoDate(dob),
      gender: isMale ? 'Nam' : 'Nữ',
      seat_row: seatRow,
      seat_col: seatCol,
      parent_contact_name: `Phụ huynh em ${fullName}`,
      parent_contact_phone: `0900${String(100000 + i)}`,
      strengths: strengthsList[i % 4],
      user_id: linkedUserId,
      status: 'active',
      created_at: new Date(lastMonday.getTime() - 9 * 86400000).toISOString(),
    })
  }

  const profiles = [
    {
      id: DEMO_USER_IDS.TEACHER,
      full_name: 'Admin Demo',
      email: 'admin.demo@example.com',
      phone: '0900000001',
    },
    {
      id: DEMO_USER_IDS.OFFICER,
      full_name: students[2].full_name,
      email: 'loptruong.demo@nth.edu.vn',
      phone: '0900000002',
    },
    {
      id: DEMO_USER_IDS.LEADER,
      full_name: students[4].full_name,
      email: 'totruong1.demo@nth.edu.vn',
      phone: '0900000003',
    },
    {
      id: DEMO_USER_IDS.STUDENT_PARENT,
      full_name: `${students[0].full_name} / PH`,
      email: 'hs-ph.demo@nth.edu.vn',
      phone: '0900100001',
    },
    {
      id: DEMO_USER_IDS.STUDENT_ONLY,
      full_name: students[1].full_name,
      email: 'hs02.demo@nth.edu.vn',
      phone: '0900100002',
    },
    {
      id: DEMO_USER_IDS.PARENT_ONLY,
      full_name: `Phụ huynh em ${students[1].full_name}`,
      email: 'ph02.demo@nth.edu.vn',
      phone: '0900100002',
    },
  ]

  const memberships = [
    {
      id: 'demo-mem-teacher',
      class_id: DEMO_CLASS_ID,
      user_id: DEMO_USER_IDS.TEACHER,
      role: 'homeroom_teacher',
      group_id: null,
      status: 'active',
      created_at: new Date(lastMonday.getTime() - 10 * 86400000).toISOString(),
    },
    {
      id: 'demo-mem-officer',
      class_id: DEMO_CLASS_ID,
      user_id: DEMO_USER_IDS.OFFICER,
      role: 'class_officer',
      group_id: null,
      status: 'active',
      created_at: new Date(lastMonday.getTime() - 9 * 86400000).toISOString(),
    },
    {
      id: 'demo-mem-leader',
      class_id: DEMO_CLASS_ID,
      user_id: DEMO_USER_IDS.LEADER,
      role: 'group_leader',
      group_id: 'demo-group-1',
      status: 'active',
      created_at: new Date(lastMonday.getTime() - 8 * 86400000).toISOString(),
    },
    {
      id: 'demo-mem-sp-parent',
      class_id: DEMO_CLASS_ID,
      user_id: DEMO_USER_IDS.STUDENT_PARENT,
      role: 'parent',
      group_id: null,
      status: 'active',
      created_at: new Date(lastMonday.getTime() - 7 * 86400000).toISOString(),
    },
    {
      id: 'demo-mem-sp-student',
      class_id: DEMO_CLASS_ID,
      user_id: DEMO_USER_IDS.STUDENT_PARENT,
      role: 'student',
      group_id: null,
      status: 'active',
      created_at: new Date(lastMonday.getTime() - 6 * 86400000).toISOString(),
    },
    {
      id: 'demo-mem-student2',
      class_id: DEMO_CLASS_ID,
      user_id: DEMO_USER_IDS.STUDENT_ONLY,
      role: 'student',
      group_id: null,
      status: 'active',
      created_at: new Date(lastMonday.getTime() - 5 * 86400000).toISOString(),
    },
    {
      id: 'demo-mem-parent2',
      class_id: DEMO_CLASS_ID,
      user_id: DEMO_USER_IDS.PARENT_ONLY,
      role: 'parent',
      group_id: null,
      status: 'active',
      created_at: new Date(lastMonday.getTime() - 4 * 86400000).toISOString(),
    },
  ]

  const studentGuardians = [
    {
      id: 'demo-guard-1',
      student_id: 'demo-student-01',
      parent_user_id: DEMO_USER_IDS.STUDENT_PARENT,
      relationship: 'Mẹ',
      verified_by: DEMO_USER_IDS.TEACHER,
      verified_at: new Date(lastMonday.getTime() - 7 * 86400000).toISOString(),
    },
    {
      id: 'demo-guard-2',
      student_id: 'demo-student-02',
      parent_user_id: DEMO_USER_IDS.PARENT_ONLY,
      relationship: 'Bố',
      verified_by: DEMO_USER_IDS.TEACHER,
      verified_at: new Date(lastMonday.getTime() - 4 * 86400000).toISOString(),
    },
  ]

  // 10 tiêu chí thi đua chuẩn THPT
  const criteria = [
    { id: 'demo-crit-1', class_id: DEMO_CLASS_ID, name: 'Phát biểu xây dựng bài tích cực', category: 'Học tập', type: 'bonus', default_points: 2, applies_to: 'student', is_active: true },
    { id: 'demo-crit-2', class_id: DEMO_CLASS_ID, name: 'Đạt điểm 9–10 kiểm tra / trả bài miệng', category: 'Học tập', type: 'bonus', default_points: 3, applies_to: 'student', is_active: true },
    { id: 'demo-crit-3', class_id: DEMO_CLASS_ID, name: 'Hỗ trợ bạn học tập hoặc tích cực trực nhật', category: 'Hoạt động', type: 'bonus', default_points: 3, applies_to: 'student', is_active: true },
    { id: 'demo-crit-4', class_id: DEMO_CLASS_ID, name: 'Tham gia hoạt động Đoàn / phong trào lớp', category: 'Hoạt động', type: 'bonus', default_points: 5, applies_to: 'student', is_active: true },
    { id: 'demo-crit-5', class_id: DEMO_CLASS_ID, name: 'Đi học muộn', category: 'Chuyên cần', type: 'penalty', default_points: -2, applies_to: 'student', is_active: true },
    { id: 'demo-crit-6', class_id: DEMO_CLASS_ID, name: 'Nghỉ học không phép', category: 'Chuyên cần', type: 'penalty', default_points: -5, applies_to: 'student', is_active: true },
    { id: 'demo-crit-7', class_id: DEMO_CLASS_ID, name: 'Không mặc đúng đồng phục / thiếu thẻ HS', category: 'Nề nếp', type: 'penalty', default_points: -2, applies_to: 'student', is_active: true },
    { id: 'demo-crit-8', class_id: DEMO_CLASS_ID, name: 'Trực nhật chưa đảm bảo sạch sẽ', category: 'Nề nếp', type: 'penalty', default_points: -2, applies_to: 'student', is_active: true },
    { id: 'demo-crit-9', class_id: DEMO_CLASS_ID, name: 'Sử dụng điện thoại trong giờ không được phép', category: 'Nề nếp', type: 'penalty', default_points: -3, applies_to: 'student', is_active: true },
    { id: 'demo-crit-10', class_id: DEMO_CLASS_ID, name: 'Chưa hoàn thành bài tập / nhiệm vụ được giao', category: 'Học tập', type: 'penalty', default_points: -2, applies_to: 'student', is_active: true },
  ].map((c, idx) => ({
    ...c,
    created_at: new Date(lastMonday.getTime() - (20 - idx) * 3600000).toISOString(),
  }))

  const weeks = [
    {
      id: 'demo-week-1',
      class_id: DEMO_CLASS_ID,
      week_number: 1,
      start_date: week1Start,
      end_date: week1End,
      status: 'locked',
      locked_by: DEMO_USER_IDS.TEACHER,
      locked_at: new Date(lastMonday.getTime() + 5 * 86400000 + 11 * 3600000).toISOString(),
      created_at: lastMonday.toISOString(),
    },
    {
      id: 'demo-week-2',
      class_id: DEMO_CLASS_ID,
      week_number: 2,
      start_date: week2Start,
      end_date: week2End,
      status: 'open',
      locked_by: null,
      locked_at: null,
      created_at: thisMonday.toISOString(),
    },
  ]

  const findStudent = (num) => students[num - 1]
  const makeEvent = (id, weekId, studentNum, criterionId, points, offsetFromWeekStart, status, note, createdBy, reviewNote = null, baseDay = lastMonday) => {
    const st = findStudent(studentNum)
    const evDate = addDays(baseDay, offsetFromWeekStart)
    return {
      id,
      class_id: DEMO_CLASS_ID,
      week_id: weekId,
      student_id: st.id,
      group_id: st.group_id,
      criterion_id: criterionId,
      event_date: toIsoDate(evDate),
      points_snapshot: points,
      note,
      status,
      created_by: createdBy,
      reviewed_by: status === 'pending' ? null : DEMO_USER_IDS.TEACHER,
      reviewed_at: status === 'pending' ? null : new Date(evDate.getTime() + 3600000 * 6).toISOString(),
      review_note: reviewNote,
      created_at: new Date(evDate.getTime() + 3600000 * 2).toISOString(),
    }
  }

  const events = [
    // Tuần 1 (đã chốt khóa)
    makeEvent('demo-ev-101', 'demo-week-1', 1, 'demo-crit-2', 3, 0, 'approved', 'Điểm 9.5 kiểm tra Toán', DEMO_USER_IDS.OFFICER),
    makeEvent('demo-ev-102', 'demo-week-1', 2, 'demo-crit-1', 2, 1, 'approved', 'Tích cực phát biểu môn Ngữ văn', DEMO_USER_IDS.LEADER),
    makeEvent('demo-ev-103', 'demo-week-1', 3, 'demo-crit-4', 5, 2, 'approved', 'Tham gia dẫn chương trình chào cờ', DEMO_USER_IDS.TEACHER),
    makeEvent('demo-ev-104', 'demo-week-1', 11, 'demo-crit-3', 3, 1, 'approved', 'Hỗ trợ bạn làm bài tập Vật lí', DEMO_USER_IDS.OFFICER),
    makeEvent('demo-ev-105', 'demo-week-1', 12, 'demo-crit-5', -2, 2, 'approved', 'Đi muộn 5 phút do hỏng xe', DEMO_USER_IDS.OFFICER),
    makeEvent('demo-ev-106', 'demo-week-1', 14, 'demo-crit-2', 3, 3, 'approved', 'Điểm 10 trả bài miệng Hóa học', DEMO_USER_IDS.TEACHER),
    makeEvent('demo-ev-107', 'demo-week-1', 21, 'demo-crit-4', 5, 2, 'approved', 'Đạt giải bóng đá mini cấp trường', DEMO_USER_IDS.OFFICER),
    makeEvent('demo-ev-108', 'demo-week-1', 23, 'demo-crit-7', -2, 3, 'approved', 'Quên đeo thẻ học sinh', DEMO_USER_IDS.OFFICER),
    makeEvent('demo-ev-109', 'demo-week-1', 25, 'demo-crit-8', -2, 4, 'approved', 'Bảng chưa lau sạch cuối giờ', DEMO_USER_IDS.OFFICER),
    makeEvent('demo-ev-110', 'demo-week-1', 31, 'demo-crit-1', 2, 1, 'approved', 'Chủ động sửa bài trên bảng', DEMO_USER_IDS.OFFICER),
    makeEvent('demo-ev-111', 'demo-week-1', 33, 'demo-crit-9', -3, 3, 'adjusted', 'Dùng điện thoại trong giờ giải lao chuyển tiết', DEMO_USER_IDS.OFFICER, 'Giảm nhẹ còn -1 do chỉ tra từ điển môn Anh'),
    makeEvent('demo-ev-112', 'demo-week-1', 35, 'demo-crit-10', -2, 4, 'approved', 'Thiếu 1 bài tập Sinh học', DEMO_USER_IDS.OFFICER),

    // Tuần 2 (đang mở)
    makeEvent('demo-ev-201', 'demo-week-2', 1, 'demo-crit-4', 5, 0, 'approved', 'Tham gia chuẩn bị báo tường 20/11', DEMO_USER_IDS.TEACHER, null, thisMonday),
    makeEvent('demo-ev-202', 'demo-week-2', 1, 'demo-crit-1', 2, 1, 'approved', 'Phát biểu xây dựng bài Tiếng Anh', DEMO_USER_IDS.LEADER, null, thisMonday),
    makeEvent('demo-ev-203', 'demo-week-2', 2, 'demo-crit-2', 3, 1, 'approved', 'Điểm 9 kiểm tra 15 phút Lịch sử', DEMO_USER_IDS.OFFICER, null, thisMonday),
    makeEvent('demo-ev-204', 'demo-week-2', 13, 'demo-crit-3', 3, 0, 'approved', 'Giúp tổ trực nhật sạch sẽ sớm', DEMO_USER_IDS.OFFICER, null, thisMonday),
    makeEvent('demo-ev-205', 'demo-week-2', 22, 'demo-crit-5', -2, 1, 'approved', 'Đi muộn giờ truy bài sáng Thứ 3', DEMO_USER_IDS.OFFICER, null, thisMonday),
    makeEvent('demo-ev-206', 'demo-week-2', 32, 'demo-crit-2', 3, 0, 'approved', 'Điểm 10 thực hành Tin học', DEMO_USER_IDS.TEACHER, null, thisMonday),

    // Sự kiện đang chờ duyệt để GVCN bấm thử kiểm duyệt ngay
    makeEvent('demo-ev-207', 'demo-week-2', 4, 'demo-crit-1', 2, 1, 'pending', 'Phát biểu tích cực tiết Vật lí', DEMO_USER_IDS.LEADER, null, thisMonday),
    makeEvent('demo-ev-208', 'demo-week-2', 15, 'demo-crit-4', 5, 1, 'pending', 'Đại diện lớp thi thuyết trình Đoàn', DEMO_USER_IDS.OFFICER, null, thisMonday),
    makeEvent('demo-ev-209', 'demo-week-2', 26, 'demo-crit-7', -2, 2, 'pending', 'Chưa sơ vin đúng quy định buổi sáng', DEMO_USER_IDS.OFFICER, null, thisMonday),
    makeEvent('demo-ev-210', 'demo-week-2', 34, 'demo-crit-3', 3, 2, 'pending', 'Hướng dẫn bạn làm bài tập Toán', DEMO_USER_IDS.OFFICER, null, thisMonday),
  ]

  // Chỉnh điểm sau điều chỉnh cho bản ghi demo-ev-111
  const ev111 = events.find((e) => e.id === 'demo-ev-111')
  if (ev111) ev111.points_snapshot = -1

  const announcements = [
    {
      id: 'demo-ann-1',
      class_id: DEMO_CLASS_ID,
      title: 'Kế hoạch sinh hoạt và học tập Tuần 2 (Dữ liệu demo)',
      content:
        'Kính gửi Quý phụ huynh và các em học sinh lớp 11A5-DEMO. Tuần này lớp tập trung duy trì nề nếp chuyên cần, hoàn thành bài kiểm tra thường xuyên giữa kỳ và chuẩn bị hoạt động trải nghiệm hướng nghiệp. Kính mời Quý phụ huynh và các em bấm nút "Tôi đã đọc và xác nhận" bên dưới.',
      category: 'Kế hoạch tuần',
      target_roles: ['student', 'parent', 'class_officer', 'group_leader'],
      due_at: addDays(now, 3).toISOString(),
      attachment_url: null,
      status: 'active',
      created_by: DEMO_USER_IDS.TEACHER,
      created_at: new Date(now.getTime() - 18 * 3600000).toISOString(),
      updated_at: new Date(now.getTime() - 18 * 3600000).toISOString(),
    },
    {
      id: 'demo-ann-2',
      class_id: DEMO_CLASS_ID,
      title: 'Thư mời họp phụ huynh giữa học kỳ I',
      content:
        'Kính mời Quý phụ huynh tham dự buổi họp trao đổi tình hình học tập, rèn luyện và định hướng ôn tập cho các em vào 08:00 Chủ nhật tuần này tại phòng học 11A5. Rất mong nhận được sự phối hợp đông đủ của gia đình.',
      category: 'Họp phụ huynh',
      target_roles: ['parent'],
      due_at: addDays(now, 5).toISOString(),
      attachment_url: null,
      status: 'active',
      created_by: DEMO_USER_IDS.TEACHER,
      created_at: new Date(now.getTime() - 2 * 86400000).toISOString(),
      updated_at: new Date(now.getTime() - 2 * 86400000).toISOString(),
    },
    {
      id: 'demo-ann-3',
      class_id: DEMO_CLASS_ID,
      title: 'Lịch kiểm tra thường xuyên Tuần 2 dành cho học sinh',
      content:
        'Các em lưu ý ôn tập: Thứ Tư kiểm tra 15 phút môn Tiếng Anh (Unit 3), Thứ Năm kiểm tra thực hành Tin học. Đề nghị các tổ trưởng nhắc nhở thành viên chuẩn bị đầy đủ đồ dùng học tập.',
      category: 'Lịch thi / Kiểm tra',
      target_roles: ['student', 'class_officer', 'group_leader'],
      due_at: addDays(now, 2).toISOString(),
      attachment_url: null,
      status: 'active',
      created_by: DEMO_USER_IDS.TEACHER,
      created_at: new Date(now.getTime() - 3 * 86400000).toISOString(),
      updated_at: new Date(now.getTime() - 3 * 86400000).toISOString(),
    },
  ]

  const acknowledgements = [
    {
      id: 'demo-ack-1',
      announcement_id: 'demo-ann-1',
      user_id: DEMO_USER_IDS.OFFICER,
      student_id: 'demo-student-03',
      acknowledged_at: new Date(now.getTime() - 10 * 3600000).toISOString(),
    },
    {
      id: 'demo-ack-2',
      announcement_id: 'demo-ann-1',
      user_id: DEMO_USER_IDS.LEADER,
      student_id: 'demo-student-05',
      acknowledged_at: new Date(now.getTime() - 9 * 3600000).toISOString(),
    },
    {
      id: 'demo-ack-3',
      announcement_id: 'demo-ann-1',
      user_id: DEMO_USER_IDS.PARENT_ONLY,
      student_id: 'demo-student-02',
      acknowledged_at: new Date(now.getTime() - 5 * 3600000).toISOString(),
    },
    {
      id: 'demo-ack-4',
      announcement_id: 'demo-ann-3',
      user_id: DEMO_USER_IDS.OFFICER,
      student_id: 'demo-student-03',
      acknowledged_at: new Date(now.getTime() - 2 * 86400000).toISOString(),
    },
  ]

  const invitations = [
    {
      id: 'demo-inv-master',
      code: DEMO_INVITE_CODE,
      class_id: DEMO_CLASS_ID,
      role: 'parent',
      group_id: null,
      student_id: 'demo-student-01',
      relationship: 'Mẹ',
      expires_at: addDays(now, 365).toISOString(),
      used_by: null,
      used_at: null,
      is_revoked: false,
      is_demo_reusable: true,
      created_by: DEMO_USER_IDS.TEACHER,
      created_at: new Date(lastMonday.getTime() - 5 * 86400000).toISOString(),
    },
    {
      id: 'demo-inv-sample-1',
      code: 'NTH-7K9P-2X',
      class_id: DEMO_CLASS_ID,
      role: 'class_officer',
      group_id: null,
      student_id: null,
      relationship: null,
      expires_at: addDays(now, 7).toISOString(),
      used_by: DEMO_USER_IDS.OFFICER,
      used_at: new Date(lastMonday.getTime() - 4 * 86400000).toISOString(),
      is_revoked: false,
      created_by: DEMO_USER_IDS.TEACHER,
      created_at: new Date(lastMonday.getTime() - 5 * 86400000).toISOString(),
    },
    {
      id: 'demo-inv-sample-2',
      code: 'NTH-4M8Q-9T',
      class_id: DEMO_CLASS_ID,
      role: 'group_leader',
      group_id: 'demo-group-2',
      student_id: null,
      relationship: null,
      expires_at: addDays(now, 6).toISOString(),
      used_by: null,
      used_at: null,
      is_revoked: false,
      created_by: DEMO_USER_IDS.TEACHER,
      created_at: new Date(now.getTime() - 2 * 86400000).toISOString(),
    },
  ]

  const auditLogs = [
    {
      id: 'demo-audit-1',
      class_id: DEMO_CLASS_ID,
      actor_id: DEMO_USER_IDS.TEACHER,
      action: 'CREATE_INVITE',
      entity_type: 'invitation_codes',
      entity_id: 'demo-inv-sample-2',
      old_data: null,
      new_data: { code: 'NTH-4M8Q-9T', role: 'group_leader' },
      reason: 'Phát hành mã mời Tổ trưởng Tổ 2',
      created_at: new Date(now.getTime() - 2 * 86400000).toISOString(),
    },
    {
      id: 'demo-audit-2',
      class_id: DEMO_CLASS_ID,
      actor_id: DEMO_USER_IDS.TEACHER,
      action: 'LOCK_WEEK',
      entity_type: 'conduct_weeks',
      entity_id: 'demo-week-1',
      old_data: { status: 'open' },
      new_data: { status: 'locked' },
      reason: 'Chốt thi đua Tuần 1 sau sinh hoạt lớp',
      created_at: new Date(lastMonday.getTime() + 5 * 86400000 + 11 * 3600000).toISOString(),
    },
    {
      id: 'demo-audit-3',
      class_id: DEMO_CLASS_ID,
      actor_id: DEMO_USER_IDS.TEACHER,
      action: 'ADJUST_AFTER_LOCK',
      entity_type: 'conduct_events',
      entity_id: 'demo-ev-111',
      old_data: { points_snapshot: -3 },
      new_data: { points_snapshot: -1 },
      reason: 'Giảm nhẹ còn -1 do chỉ tra từ điển môn Anh',
      created_at: new Date(lastMonday.getTime() + 5 * 86400000 + 12 * 3600000).toISOString(),
    },
  ]

  return {
    version: 1,
    classes: [
      {
        id: DEMO_CLASS_ID,
        name: '11A5-DEMO',
        school_year: '2026-2027',
        base_weekly_score: 100,
        homeroom_teacher_id: DEMO_USER_IDS.TEACHER,
        is_active: true,
        created_at: new Date(lastMonday.getTime() - 10 * 86400000).toISOString(),
      },
    ],
    profiles,
    class_memberships: memberships,
    study_groups: groups,
    students,
    student_guardians: studentGuardians,
    conduct_criteria: criteria,
    conduct_weeks: weeks,
    conduct_events: events,
    announcements,
    announcement_acknowledgements: acknowledgements,
    invitation_codes: invitations,
    audit_logs: auditLogs,
  }
}

export function loadDemoDb() {
  try {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY)
    if (!raw) {
      const seed = createInitialDemoDb()
      saveDemoDb(seed)
      return seed
    }
    const parsed = JSON.parse(raw)
    if (!parsed || !Array.isArray(parsed.classes) || !Array.isArray(parsed.students)) {
      const seed = createInitialDemoDb()
      saveDemoDb(seed)
      return seed
    }
    return parsed
  } catch (err) {
    console.warn('Không đọc được localStorage, khởi tạo lại dữ liệu giả lập:', err)
    const seed = createInitialDemoDb()
    saveDemoDb(seed)
    return seed
  }
}

export function saveDemoDb(db) {
  try {
    window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(db))
  } catch (err) {
    console.error('Không thể lưu dữ liệu vào localStorage:', err)
  }
}

export function resetDemoDb() {
  const seed = createInitialDemoDb()
  saveDemoDb(seed)
  notifyDemoAuthChange('DATA_RESET')
  return seed
}

export function buildDemoSession(userId, db = loadDemoDb()) {
  if (!userId) return null
  const profile = db.profiles.find((p) => p.id === userId)
  if (!profile) return null
  return {
    user: {
      id: profile.id,
      email: profile.email,
      user_metadata: {
        full_name: profile.full_name,
        name: profile.full_name,
      },
    },
    isDemo: true,
  }
}

export function loadDemoSession() {
  try {
    const userId = window.localStorage.getItem(DEMO_SESSION_KEY)
    if (!userId) return null
    const db = loadDemoDb()
    return buildDemoSession(userId, db)
  } catch {
    return null
  }
}

export function saveDemoSession(userId, preferredRole = null) {
  try {
    if (!userId) {
      window.localStorage.removeItem(DEMO_SESSION_KEY)
      window.localStorage.removeItem(`${DEMO_SESSION_KEY}_role`)
    } else {
      window.localStorage.setItem(DEMO_SESSION_KEY, userId)
      if (preferredRole) {
        window.localStorage.setItem(`${DEMO_SESSION_KEY}_role`, preferredRole)
      } else {
        window.localStorage.removeItem(`${DEMO_SESSION_KEY}_role`)
      }
    }
  } catch (err) {
    console.error('Không lưu được phiên demo:', err)
  }
  notifyDemoAuthChange('SESSION_CHANGE')
}

export function getDemoPreferredRole() {
  try {
    return window.localStorage.getItem(`${DEMO_SESSION_KEY}_role`) || null
  } catch {
    return null
  }
}

export function clearDemoSession() {
  saveDemoSession(null)
}

export function getCurrentDemoUserId() {
  try {
    return window.localStorage.getItem(DEMO_SESSION_KEY) || null
  } catch {
    return null
  }
}

export function appendAuditLog(db, { classId, actorId, action, entityType, entityId = null, oldData = null, newData = null, reason = null }) {
  db.audit_logs.unshift({
    id: generateDemoId('audit'),
    class_id: classId,
    actor_id: actorId || DEMO_USER_IDS.TEACHER,
    action,
    entity_type: entityType,
    entity_id: entityId,
    old_data: oldData,
    new_data: newData,
    reason,
    created_at: new Date().toISOString(),
  })
}

export function computeWeeklyGroupScores(db, classId, weekId) {
  const cls = db.classes.find((c) => c.id === classId)
  const base = cls?.base_weekly_score ?? 100
  const activeStudents = db.students.filter((s) => s.class_id === classId && s.status === 'active')
  const approvedEvents = db.conduct_events.filter(
    (e) =>
      e.class_id === classId &&
      e.week_id === weekId &&
      (e.status === 'approved' || e.status === 'adjusted')
  )

  const groups = db.study_groups
    .filter((g) => g.class_id === classId)
    .sort((a, b) => a.sort_order - b.sort_order)

  return groups
    .map((g) => {
      const groupStudents = activeStudents.filter((s) => s.group_id === g.id)
      let totalBonus = 0
      let totalPenalty = 0
      let sumFinal = 0

      for (const s of groupStudents) {
        let stuDelta = 0
        for (const ev of approvedEvents) {
          if (ev.student_id === s.id) {
            stuDelta += Number(ev.points_snapshot) || 0
            if (ev.points_snapshot > 0) totalBonus += Number(ev.points_snapshot)
            if (ev.points_snapshot < 0) totalPenalty += Number(ev.points_snapshot)
          }
        }
        sumFinal += base + stuDelta
      }

      const avg = groupStudents.length > 0 ? Math.round((sumFinal / groupStudents.length) * 100) / 100 : base

      return {
        group_id: g.id,
        group_name: g.name,
        student_count: groupStudents.length,
        total_bonus: totalBonus,
        total_penalty: totalPenalty,
        average_score: avg,
        sort_order: g.sort_order,
      }
    })
    .sort((a, b) => b.average_score - a.average_score || a.sort_order - b.sort_order)
}

export function computeWeeklyStudentScores(db, classId, weekId, viewerUserId = null) {
  const cls = db.classes.find((c) => c.id === classId)
  const base = cls?.base_weekly_score ?? 100
  const groupMap = Object.fromEntries(db.study_groups.map((g) => [g.id, g.name]))

  const userMemberships = viewerUserId
    ? db.class_memberships.filter(
        (m) => m.class_id === classId && m.user_id === viewerUserId && m.status === 'active'
      )
    : []

  const isTeacherOrOfficer =
    !viewerUserId ||
    userMemberships.some((m) => m.role === 'homeroom_teacher' || m.role === 'class_officer')
  const leaderGroupId = userMemberships.find((m) => m.role === 'group_leader')?.group_id || null
  const guardianStudentIds = new Set(
    db.student_guardians
      .filter((g) => g.parent_user_id === viewerUserId)
      .map((g) => g.student_id)
  )

  const approvedEvents = db.conduct_events.filter(
    (e) =>
      e.class_id === classId &&
      e.week_id === weekId &&
      (e.status === 'approved' || e.status === 'adjusted')
  )

  return db.students
    .filter((s) => {
      if (s.class_id !== classId || s.status !== 'active') return false
      if (isTeacherOrOfficer) return true
      if (leaderGroupId && s.group_id === leaderGroupId) return true
      if (s.user_id === viewerUserId) return true
      if (guardianStudentIds.has(s.id)) return true
      return false
    })
    .map((s) => {
      let bonusPoints = 0
      let penaltyPoints = 0
      let eventCount = 0
      for (const ev of approvedEvents) {
        if (ev.student_id === s.id) {
          eventCount += 1
          if (ev.points_snapshot > 0) bonusPoints += Number(ev.points_snapshot)
          if (ev.points_snapshot < 0) penaltyPoints += Number(ev.points_snapshot)
        }
      }
      return {
        student_id: s.id,
        student_code: s.student_code,
        full_name: s.full_name,
        group_id: s.group_id,
        group_name: groupMap[s.group_id] || 'Chưa phân tổ',
        base_score: base,
        bonus_points: bonusPoints,
        penalty_points: penaltyPoints,
        total_score: base + bonusPoints + penaltyPoints,
        event_count: eventCount,
      }
    })
    .sort((a, b) => b.total_score - a.total_score || a.student_code.localeCompare(b.student_code))
}
