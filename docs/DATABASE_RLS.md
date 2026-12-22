# DATABASE_RLS.md — Thiết kế cơ sở dữ liệu, Phân quyền RLS và Tuân thủ pháp lý

## 1. Nguyên tắc thiết kế dữ liệu
1. **Dữ liệu gốc vs Dữ liệu tính toán:** Không lưu cứng tổng điểm thi đua vào bảng học sinh hay bảng tổ. Lưu từng sự kiện gốc trong `conduct_events` kèm `points_snapshot` tại thời điểm ghi nhận. Điểm tuần luôn được tính động từ `classes.base_weekly_score + SUM(points_snapshot)` của các sự kiện `approved` hoặc `adjusted`.
2. **Bảo toàn lịch sử khi đổi tiêu chí:** Khi GVCN chỉnh sửa điểm mặc định của một tiêu chí trong `conduct_criteria`, các sự kiện đã ghi trong quá khứ giữ nguyên `points_snapshot` cũ.
3. **Khóa kỳ và truy vết sau chốt:** Tuần đã chuyển sang trạng thái `locked` sẽ chặn Ban cán sự thêm/sửa. GVCN chỉ được điều chỉnh thông qua hàm chuyên dụng bắt buộc ghi lý do (`review_note`) và lưu nhật ký vào `audit_logs`.
4. **Thu thập tối giản:** Chỉ lưu các trường thiết yếu cho công tác chủ nhiệm; tuyệt đối không lưu dữ liệu sức khỏe nhạy cảm hoặc chi tiết đời tư gia đình.

---

## 2. Sơ đồ quan hệ dữ liệu (ERD)

```text
auth.users (Supabase Auth)
    │ 1:1
    ▼
[profiles] ◄───────────────────────┐
    │ 1:N                          │ 1:N
    ▼                              ▼
[class_memberships] ──N:1──► [classes] ◄──1:N── [study_groups]
                                 │                   │ 1:N
          ┌──────────────────────┼─────────────┐     ▼
          │ 1:N                  │ 1:N         └─► [students] ◄──N:M── [student_guardians] ──► [profiles]
          ▼                      ▼                     │ 1:N
   [conduct_criteria]     [conduct_weeks]              │
          │ 1:N                  │ 1:N                 │
          └──────────► [conduct_events] ◄──────────────┘

[classes] ──1:N──► [announcements] ──1:N──► [announcement_acknowledgements] ──N:1──► [profiles]
[classes] ──1:N──► [invitation_codes]
[classes] ──1:N──► [audit_logs]
```

---

## 3. Đặc tả chi tiết 13 bảng Giai đoạn 1

### Các kiểu ENUM dùng chung
- `member_role`: `'homeroom_teacher'`, `'class_officer'`, `'group_leader'`, `'student'`, `'parent'`
- `criterion_type`: `'bonus'`, `'penalty'`
- `criterion_scope`: `'student'`, `'group'`
- `week_status`: `'open'`, `'locked'`
- `conduct_event_status`: `'pending'`, `'approved'`, `'rejected'`, `'adjusted'`
- `announcement_status`: `'active'`, `'closed'`

### Bảng 1: `profiles`
- **Nhiệm vụ:** Lưu thông tin hiển thị của tài khoản đăng nhập (tự tạo qua trigger khi có `auth.users` mới).
- **Trường:**
  - `id` (`uuid`, PK, FK → `auth.users.id` ON DELETE CASCADE)
  - `full_name` (`text`, NOT NULL)
  - `email` (`text`)
  - `phone` (`text`, nullable)
  - `created_at` (`timestamptz`, DEFAULT now())
  - `updated_at` (`timestamptz`, DEFAULT now())

### Bảng 2: `classes`
- **Nhiệm vụ:** Quản lý thông tin lớp học theo năm học (sẵn sàng mở rộng đa lớp).
- **Trường:**
  - `id` (`uuid`, PK, DEFAULT gen_random_uuid())
  - `name` (`text`, NOT NULL — VD: `'11A1'`)
  - `school_year` (`text`, NOT NULL — VD: `'2026-2027'`)
  - `base_weekly_score` (`int`, NOT NULL, DEFAULT 100)
  - `homeroom_teacher_id` (`uuid`, NOT NULL, FK → `profiles.id`)
  - `is_active` (`boolean`, NOT NULL, DEFAULT true)
  - `created_at`, `updated_at` (`timestamptz`)
- **Ràng buộc:** `UNIQUE(name, school_year)`

### Bảng 3: `study_groups`
- **Nhiệm vụ:** Danh sách các tổ học tập trong lớp.
- **Trường:**
  - `id` (`uuid`, PK)
  - `class_id` (`uuid`, NOT NULL, FK → `classes.id` ON DELETE CASCADE)
  - `name` (`text`, NOT NULL — VD: `'Tổ 1'`)
  - `sort_order` (`int`, NOT NULL, DEFAULT 1)
  - `created_at` (`timestamptz`)
- **Ràng buộc:** `UNIQUE(class_id, name)`

### Bảng 4: `students`
- **Nhiệm vụ:** Hồ sơ số tối giản của học sinh và tọa độ chỗ ngồi sơ đồ lớp.
- **Trường:**
  - `id` (`uuid`, PK)
  - `class_id` (`uuid`, NOT NULL, FK → `classes.id` ON DELETE CASCADE)
  - `group_id` (`uuid`, nullable, FK → `study_groups.id` ON DELETE SET NULL)
  - `student_code` (`text`, NOT NULL)
  - `full_name` (`text`, NOT NULL)
  - `date_of_birth` (`date`, nullable)
  - `gender` (`text`, nullable)
  - `seat_row` (`int`, nullable)
  - `seat_col` (`int`, nullable)
  - `parent_contact_name` (`text`, nullable)
  - `parent_contact_phone` (`text`, nullable — **chỉ GVCN và chính PH/HS xem**)
  - `strengths` (`text`, nullable — sở trường phục vụ hoạt động lớp)
  - `user_id` (`uuid`, nullable, FK → `profiles.id` ON DELETE SET NULL — liên kết tài khoản HS)
  - `status` (`text`, NOT NULL, DEFAULT `'active'` — `'active'` / `'transferred'`)
  - `created_at`, `updated_at` (`timestamptz`)
- **Ràng buộc & Chỉ mục:** `UNIQUE(class_id, student_code)`, `INDEX(class_id, group_id)`, `INDEX(user_id)`.

### Bảng 5: `class_memberships`
- **Nhiệm vụ:** Bảng phân quyền trung tâm cho RLS, xác định người dùng thuộc lớp nào với vai trò gì.
- **Trường:**
  - `id` (`uuid`, PK)
  - `class_id` (`uuid`, NOT NULL, FK → `classes.id` ON DELETE CASCADE)
  - `user_id` (`uuid`, NOT NULL, FK → `profiles.id` ON DELETE CASCADE)
  - `role` (`member_role`, NOT NULL)
  - `group_id` (`uuid`, nullable, FK → `study_groups.id` ON DELETE SET NULL — bắt buộc khi `role = 'group_leader'`)
  - `status` (`text`, NOT NULL, DEFAULT `'active'` — `'active'` / `'revoked'`)
  - `created_at`, `updated_at` (`timestamptz`)
- **Ràng buộc & Chỉ mục:** `UNIQUE(class_id, user_id, role)`, `INDEX(user_id, class_id, status)`.

### Bảng 6: `student_guardians`
- **Nhiệm vụ:** Liên kết Nhiều–Nhiều giữa tài khoản Phụ huynh và Học sinh đã qua xác minh.
- **Trường:**
  - `id` (`uuid`, PK)
  - `student_id` (`uuid`, NOT NULL, FK → `students.id` ON DELETE CASCADE)
  - `parent_user_id` (`uuid`, NOT NULL, FK → `profiles.id` ON DELETE CASCADE)
  - `relationship` (`text`, NOT NULL — `'Bố'`, `'Mẹ'`, `'Người giám hộ'`)
  - `verified_by` (`uuid`, NOT NULL, FK → `profiles.id`)
  - `verified_at` (`timestamptz`, NOT NULL, DEFAULT now())
- **Ràng buộc & Chỉ mục:** `UNIQUE(student_id, parent_user_id)`, `INDEX(parent_user_id)`, `INDEX(student_id)`.

### Bảng 7: `invitation_codes`
- **Nhiệm vụ:** Mã mời 1 lần do GVCN phát hành để cấp quyền tự động an toàn.
- **Trường:**
  - `id` (`uuid`, PK)
  - `code` (`text`, NOT NULL, UNIQUE — ngẫu nhiên 8–10 ký tự)
  - `class_id` (`uuid`, NOT NULL, FK → `classes.id` ON DELETE CASCADE)
  - `role` (`member_role`, NOT NULL — không cho tạo vai trò `homeroom_teacher` qua mã mời thông thường)
  - `group_id` (`uuid`, nullable, FK → `study_groups.id`)
  - `student_id` (`uuid`, nullable, FK → `students.id`)
  - `relationship` (`text`, nullable — dùng khi `role = 'parent'`)
  - `expires_at` (`timestamptz`, NOT NULL)
  - `used_by` (`uuid`, nullable, FK → `profiles.id`)
  - `used_at` (`timestamptz`, nullable)
  - `is_revoked` (`boolean`, NOT NULL, DEFAULT false)
  - `created_by` (`uuid`, NOT NULL, FK → `profiles.id`)
  - `created_at` (`timestamptz`, DEFAULT now())
- **Chỉ mục:** `INDEX(code)`, `INDEX(class_id)`.

### Bảng 8: `conduct_criteria`
- **Nhiệm vụ:** Danh mục tiêu chí cộng/trừ điểm do GVCN tùy biến.
- **Trường:**
  - `id` (`uuid`, PK)
  - `class_id` (`uuid`, NOT NULL, FK → `classes.id` ON DELETE CASCADE)
  - `name` (`text`, NOT NULL)
  - `category` (`text`, NOT NULL — `'Chuyên cần'`, `'Nề nếp'`, `'Học tập'`, `'Hoạt động'`)
  - `type` (`criterion_type`, NOT NULL)
  - `default_points` (`int`, NOT NULL — dương cho `bonus`, âm cho `penalty`)
  - `applies_to` (`criterion_scope`, NOT NULL, DEFAULT `'student'`)
  - `is_active` (`boolean`, NOT NULL, DEFAULT true)
  - `created_at`, `updated_at` (`timestamptz`)
- **Chỉ mục:** `INDEX(class_id, is_active)`.

### Bảng 9: `conduct_weeks`
- **Nhiệm vụ:** Quản lý các kỳ thi đua theo tuần và trạng thái khóa chốt kỳ.
- **Trường:**
  - `id` (`uuid`, PK)
  - `class_id` (`uuid`, NOT NULL, FK → `classes.id` ON DELETE CASCADE)
  - `week_number` (`int`, NOT NULL)
  - `start_date` (`date`, NOT NULL)
  - `end_date` (`date`, NOT NULL)
  - `status` (`week_status`, NOT NULL, DEFAULT `'open'`)
  - `locked_by` (`uuid`, nullable, FK → `profiles.id`)
  - `locked_at` (`timestamptz`, nullable)
  - `created_at` (`timestamptz`)
- **Ràng buộc & Chỉ mục:** `UNIQUE(class_id, week_number)`, `CHECK(end_date >= start_date)`, `INDEX(class_id, status)`.

### Bảng 10: `conduct_events`
- **Nhiệm vụ:** Lưu từng sự kiện vi phạm hoặc thành tích có lịch sử đầy đủ.
- **Trường:**
  - `id` (`uuid`, PK)
  - `class_id` (`uuid`, NOT NULL, FK → `classes.id` ON DELETE CASCADE)
  - `week_id` (`uuid`, NOT NULL, FK → `conduct_weeks.id` ON DELETE RESTRICT)
  - `student_id` (`uuid`, NOT NULL, FK → `students.id` ON DELETE CASCADE)
  - `group_id` (`uuid`, nullable, FK → `study_groups.id` — lưu tổ tại thời điểm sự kiện xảy ra)
  - `criterion_id` (`uuid`, NOT NULL, FK → `conduct_criteria.id` ON DELETE RESTRICT)
  - `event_date` (`date`, NOT NULL)
  - `points_snapshot` (`int`, NOT NULL)
  - `note` (`text`, nullable)
  - `status` (`conduct_event_status`, NOT NULL, DEFAULT `'pending'`)
  - `created_by` (`uuid`, NOT NULL, FK → `profiles.id`)
  - `reviewed_by` (`uuid`, nullable, FK → `profiles.id`)
  - `reviewed_at` (`timestamptz`, nullable)
  - `review_note` (`text`, nullable — bắt buộc nhập khi từ chối hoặc điều chỉnh sau chốt)
  - `created_at`, `updated_at` (`timestamptz`)
- **Chỉ mục:** `INDEX(class_id, week_id, status)`, `INDEX(student_id, week_id)`, `INDEX(created_by)`.

### Bảng 11: `announcements`
- **Nhiệm vụ:** Bảng tin lớp học phân theo đối tượng nhận.
- **Trường:**
  - `id` (`uuid`, PK)
  - `class_id` (`uuid`, NOT NULL, FK → `classes.id` ON DELETE CASCADE)
  - `title` (`text`, NOT NULL)
  - `content` (`text`, NOT NULL)
  - `category` (`text`, NOT NULL — `'Kế hoạch tuần'`, `'Lịch thi'`, `'Họp phụ huynh'`, `'Hoạt động'`, `'Khác'`)
  - `target_roles` (`text[]`, NOT NULL — tập con của `['student', 'parent', 'class_officer', 'group_leader']`)
  - `due_at` (`timestamptz`, nullable)
  - `attachment_url` (`text`, nullable — liên kết ngoài an toàn nếu có)
  - `status` (`announcement_status`, NOT NULL, DEFAULT `'active'`)
  - `created_by` (`uuid`, NOT NULL, FK → `profiles.id`)
  - `created_at`, `updated_at` (`timestamptz`)
- **Chỉ mục:** `INDEX(class_id, status, created_at DESC)`.

### Bảng 12: `announcement_acknowledgements`
- **Nhiệm vụ:** Lưu dấu vết bấm "Đã xem / Xác nhận" chống trùng lặp.
- **Trường:**
  - `id` (`uuid`, PK)
  - `announcement_id` (`uuid`, NOT NULL, FK → `announcements.id` ON DELETE CASCADE)
  - `user_id` (`uuid`, NOT NULL, FK → `profiles.id` ON DELETE CASCADE)
  - `student_id` (`uuid`, nullable, FK → `students.id` ON DELETE CASCADE — xác định phụ huynh xác nhận cho con nào nếu có nhiều con)
  - `acknowledged_at` (`timestamptz`, NOT NULL, DEFAULT now())
- **Ràng buộc chống trùng:** `UNIQUE NULLS NOT DISTINCT (announcement_id, user_id, student_id)`.
- **Chỉ mục:** `INDEX(announcement_id)`, `INDEX(user_id)`.

### Bảng 13: `audit_logs`
- **Nhiệm vụ:** Nhật ký kiểm toán chỉ cho phép ghi thêm (append-only), không ai được sửa hoặc xóa.
- **Trường:**
  - `id` (`uuid`, PK)
  - `class_id` (`uuid`, NOT NULL, FK → `classes.id` ON DELETE CASCADE)
  - `actor_id` (`uuid`, NOT NULL, FK → `profiles.id`)
  - `action` (`text`, NOT NULL — VD: `APPROVE_EVENT`, `REJECT_EVENT`, `LOCK_WEEK`, `ADJUST_AFTER_LOCK`, `REDEEM_INVITE`, `REVOKE_MEMBER`)
  - `entity_type` (`text`, NOT NULL)
  - `entity_id` (`uuid`, nullable)
  - `old_data` (`jsonb`, nullable)
  - `new_data` (`jsonb`, nullable)
  - `reason` (`text`, nullable)
  - `created_at` (`timestamptz`, NOT NULL, DEFAULT now())
- **Chỉ mục:** `INDEX(class_id, created_at DESC)`.

### Bảng dự phòng Giai đoạn 2 (Chưa tạo ở GĐ 1)
- `periodic_remarks`: Lưu nhận xét định kỳ của GVCN cho từng học sinh (Sổ liên lạc cá nhân hóa).
- `counseling_messages`: Hộp thư Góc lắng nghe và tư vấn riêng tư (chỉ triển khai khi có quy trình bảo mật và xử lý phù hợp).

---

## 4. Views và Hàm xử lý bảo mật (PostgreSQL RPC)

1. **View `student_directory_public_view` (Bảo vệ cấp cột):**
   - Chỉ chọn `id, class_id, group_id, student_code, full_name, seat_row, seat_col, status` từ bảng `students` với `security_invoker = true` (hoặc hàm lọc an toàn theo `class_memberships`).
   - Cho phép Ban cán sự xem danh sách học sinh để chấm thi đua mà **tuyệt đối không đọc được `parent_contact_phone` và `parent_contact_name`**.
2. **View tổng hợp thi đua (`weekly_student_scores_view`, `weekly_group_scores_view`):**
   - Tính tổng điểm tuần của từng học sinh và trung bình điểm theo Tổ từ các sự kiện có trạng thái `approved` hoặc `adjusted`.
3. **RPC `redeem_invite_code(p_code text)` (`SECURITY DEFINER`, cố định `SET search_path = public`):**
   - Kiểm tra `auth.uid()` tồn tại; tìm mã chưa dùng, chưa thu hồi, chưa hết hạn; tự động ghi vào `class_memberships` (và cập nhật `students.user_id` nếu là HS hoặc thêm `student_guardians` nếu là PH); đánh dấu mã đã sử dụng và ghi vào `audit_logs`.
4. **RPC `lock_conduct_week(p_week_id uuid)` & `adjust_locked_conduct_event(p_event_id uuid, p_new_points int, p_reason text)`:**
   - Chỉ cho phép `homeroom_teacher` của lớp đó thực thi; bắt buộc `p_reason` không rỗng khi điều chỉnh sau chốt; tự động ghi `old_data` và `new_data` vào `audit_logs`.

---

## 5. Ma trận phân quyền RLS theo bảng

| Bảng | `homeroom_teacher` | `class_officer` | `group_leader` | `student` | `parent` | `anon` (chưa đăng nhập) |
|---|---|---|---|---|---|---|
| `students` (bảng gốc) | C, R, U, D (lớp mình) | Không đọc trực tiếp (dùng View an toàn) | Không đọc trực tiếp (dùng View an toàn theo tổ) | R (chỉ `user_id = auth.uid()`) | R (chỉ con trong `student_guardians`) | Chặn 100% |
| `study_groups` | C, R, U, D | R (lớp mình) | R (lớp mình) | R (lớp mình) | R (lớp mình) | Chặn 100% |
| `conduct_criteria` | C, R, U | R (`is_active = true`) | R (`is_active = true`) | R | R | Chặn 100% |
| `conduct_weeks` | C, R, U | R | R | R | R | Chặn 100% |
| `conduct_events` | C, R, U (duyệt/điều chỉnh) | C, R (lớp); U/D chỉ bản ghi mình tạo + `pending` + tuần `open` | C, R (chỉ tổ mình); U/D chỉ bản ghi mình tạo + `pending` + tuần `open` | R (chỉ sự kiện `approved`/`adjusted` của mình) | R (chỉ sự kiện `approved`/`adjusted` của con mình) | Chặn 100% |
| `announcements` | C, R, U, D | R (khớp `target_roles`) | R (khớp `target_roles`) | R (`'student'` trong `target_roles`) | R (`'parent'` trong `target_roles`) | Chặn 100% |
| `announcement_acknowledgements` | R (toàn lớp) | C, R (của bản thân) | C, R (của bản thân) | C, R (của bản thân) | C, R (của bản thân cho con mình) | Chặn 100% |
| `class_memberships` | R, U (thu hồi) | R (chỉ bản ghi của mình) | R (chỉ bản ghi của mình) | R (chỉ bản ghi của mình) | R (chỉ bản ghi của mình) | Chặn 100% |
| `invitation_codes` | C, R, U (thu hồi) | Chặn trực tiếp (chỉ qua RPC) | Chặn trực tiếp | Chặn trực tiếp | Chặn trực tiếp | Chặn 100% |
| `audit_logs` | R (lớp mình, cấm U/D) | Chặn 100% | Chặn 100% | Chặn 100% | Chặn 100% | Chặn 100% |

---

## 6. Đối chiếu pháp lý Việt Nam và bảo vệ dữ liệu học sinh

### 6.1. Yêu cầu pháp lý cần tuân thủ (Nguồn văn bản chính thức)
- **Nghị định 13/2023/NĐ-CP** của Chính phủ về Bảo vệ dữ liệu cá nhân: Tuân thủ nguyên tắc thu thập đúng mục đích, giới hạn phạm vi dữ liệu và **Điều 20** (xử lý dữ liệu cá nhân của trẻ em phải có sự đồng ý của trẻ em từ đủ 7 tuổi trở lên và sự đồng ý của cha, mẹ hoặc người giám hộ).
- **Luật Trẻ em 2016** (Luật số 102/2016/QH13, **Điều 21** về quyền bí mật đời sống riêng tư) và **Nghị định 56/2017/NĐ-CP** (Chương IV về bảo vệ trẻ em trên môi trường mạng).
- **Lưu ý rà soát cập nhật:** Trước khi đưa dữ liệu học sinh thật vào hệ thống (Mốc 6), cần đối chiếu thêm các điều khoản có hiệu lực hiện hành của **Luật Bảo vệ dữ liệu cá nhân** (hiệu lực từ năm 2026) trên Cổng thông tin điện tử Chính phủ.
- **Thủ tục bắt buộc trước Mốc 6:** Báo cáo Ban Giám hiệu trường THPT Nam Tiền Hải và gửi phiếu thông báo/xác nhận đồng ý của phụ huynh và học sinh về mục đích thu thập, phạm vi truy cập và cam kết xóa/lưu trữ dữ liệu khi kết thúc năm học.

### 6.2. Khuyến nghị kỹ thuật (Best Practices)
- Không tạo bucket công khai trên Supabase Storage cho tài liệu học sinh; nếu dùng ở GĐ 2 bắt buộc dùng Private Bucket + Signed URL ngắn hạn.
- Thiết lập cơ chế kiểm tra `SECURITY DEFINER` luôn khóa `search_path = public` để chống tấn công chiếm quyền hàm PostgreSQL.
- Toàn bộ tài liệu hướng dẫn, ảnh chụp minh chứng SKKN chỉ dùng dữ liệu giả lập chuẩn hóa.