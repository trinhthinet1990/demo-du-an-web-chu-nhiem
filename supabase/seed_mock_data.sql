-- ============================================================================
-- seed_mock_data.sql — DỮ LIỆU GIẢ LẬP 100% PHỤC VỤ KIỂM THỬ (MỐC 4 & MỐC 5)
-- Hướng dẫn: Sau khi GVCN đăng nhập Google 1 lần trên app, thay đúng Gmail
-- ở dòng v_teacher_email bên dưới rồi chạy trong Supabase SQL Editor.
-- ============================================================================

DO $$
DECLARE
  v_teacher_email text := 'admin.demo@example.com'; -- <-- Email giả lập GVCN / Admin Demo
  v_teacher_id uuid;
  v_class_id uuid;
  v_group_ids uuid[];
  v_i int;
  v_group_idx int;
  v_row int;
  v_col int;
  v_ho text[] := ARRAY['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Vũ', 'Đặng', 'Bùi', 'Đỗ', 'Ngô'];
  v_dem_nam text[] := ARRAY['Minh', 'Quang', 'Đức', 'Gia', 'Bảo', 'Tuấn', 'Hoàng', 'Anh'];
  v_dem_nu text[] := ARRAY['Thị', 'Ngọc', 'Phương', 'Khánh', 'Thùy', 'Hồng', 'Thanh', 'Mai'];
  v_ten_nam text[] := ARRAY['An', 'Bình', 'Cường', 'Dũng', 'Huy', 'Khôi', 'Long', 'Nam', 'Phúc', 'Sơn'];
  v_ten_nu text[] := ARRAY['Anh', 'Chi', 'Hà', 'Hương', 'Lan', 'Linh', 'My', 'Ngân', 'Trang', 'Vy'];
  v_full_name text;
  v_gender text;
BEGIN
  SELECT id INTO v_teacher_id FROM public.profiles WHERE lower(email) = lower(v_teacher_email) LIMIT 1;
  IF v_teacher_id IS NULL THEN
    RAISE EXCEPTION 'Không tìm thấy tài khoản % trong bảng profiles. Hãy đăng nhập Google 1 lần trên Web App trước rồi chạy lại tệp này.', v_teacher_email;
  END IF;

  -- Tạo lớp giả lập
  INSERT INTO public.classes (name, school_year, base_weekly_score, homeroom_teacher_id)
  VALUES ('11A5-DEMO', '2026-2027', 100, v_teacher_id)
  ON CONFLICT (name, school_year) DO UPDATE SET homeroom_teacher_id = EXCLUDED.homeroom_teacher_id
  RETURNING id INTO v_class_id;

  -- Gán quyền GVCN cho thầy
  INSERT INTO public.class_memberships (class_id, user_id, role, status)
  VALUES (v_class_id, v_teacher_id, 'homeroom_teacher', 'active')
  ON CONFLICT (class_id, user_id, role) DO UPDATE SET status = 'active';

  -- Tạo 4 tổ học tập
  v_group_ids := ARRAY[]::uuid[];
  FOR v_i IN 1..4 LOOP
    DECLARE v_gid uuid;
    BEGIN
      INSERT INTO public.study_groups (class_id, name, sort_order)
      VALUES (v_class_id, 'Tổ ' || v_i, v_i)
      ON CONFLICT (class_id, name) DO UPDATE SET sort_order = EXCLUDED.sort_order
      RETURNING id INTO v_gid;
      v_group_ids := array_append(v_group_ids, v_gid);
    END;
  END LOOP;

  -- Tạo 40 học sinh giả lập (mỗi tổ 10 học sinh, chia 5 bàn x 2 chỗ)
  FOR v_i IN 1..40 LOOP
    v_group_idx := ((v_i - 1) / 10) + 1; -- Tổ 1..4
    v_row := (((v_i - 1) % 10) / 2) + 1; -- Hàng bàn 1..5
    v_col := (v_group_idx - 1) * 2 + ((v_i - 1) % 2) + 1; -- Cột ghế 1..8

    IF v_i % 2 = 1 THEN
      v_gender := 'Nam';
      v_full_name := v_ho[((v_i - 1) % 10) + 1] || ' ' || v_dem_nam[((v_i - 1) % 8) + 1] || ' ' || v_ten_nam[((v_i - 1) % 10) + 1];
    ELSE
      v_gender := 'Nữ';
      v_full_name := v_ho[((v_i + 2) % 10) + 1] || ' ' || v_dem_nu[((v_i - 1) % 8) + 1] || ' ' || v_ten_nu[((v_i - 1) % 10) + 1];
    END IF;

    INSERT INTO public.students (
      class_id, group_id, student_code, full_name, date_of_birth, gender,
      seat_row, seat_col, parent_contact_name, parent_contact_phone, strengths
    )
    VALUES (
      v_class_id,
      v_group_ids[v_group_idx],
      'DEMO-' || lpad(v_i::text, 2, '0'),
      v_full_name,
      DATE '2010-01-01' + ((v_i * 9) % 360),
      v_gender,
      v_row,
      v_col,
      'Phụ huynh em ' || v_full_name,
      '0900' || lpad((100000 + v_i)::text, 6, '0'), -- SĐT giả lập 0900xxxxxx
      CASE WHEN v_i % 4 = 0 THEN 'Văn nghệ, thuyết trình'
           WHEN v_i % 4 = 1 THEN 'Tin học, Toán'
           WHEN v_i % 4 = 2 THEN 'Thể thao, đoàn đội'
           ELSE 'Tiếng Anh, hỗ trợ bạn học' END
    )
    ON CONFLICT (class_id, student_code) DO NOTHING;
  END LOOP;

  -- Tạo 10 tiêu chí thi đua chuẩn THPT
  IF NOT EXISTS (SELECT 1 FROM public.conduct_criteria WHERE class_id = v_class_id) THEN
    INSERT INTO public.conduct_criteria (class_id, name, category, type, default_points) VALUES
      (v_class_id, 'Phát biểu xây dựng bài tích cực', 'Học tập', 'bonus', 2),
      (v_class_id, 'Đạt điểm 9–10 kiểm tra / trả bài miệng', 'Học tập', 'bonus', 3),
      (v_class_id, 'Hỗ trợ bạn học tập hoặc tích cực trực nhật', 'Hoạt động', 'bonus', 3),
      (v_class_id, 'Tham gia hoạt động Đoàn / phong trào lớp', 'Hoạt động', 'bonus', 5),
      (v_class_id, 'Đi học muộn', 'Chuyên cần', 'penalty', -2),
      (v_class_id, 'Nghỉ học không phép', 'Chuyên cần', 'penalty', -5),
      (v_class_id, 'Không mặc đúng đồng phục / thiếu thẻ HS', 'Nề nếp', 'penalty', -2),
      (v_class_id, 'Trực nhật chưa đảm bảo sạch sẽ', 'Nề nếp', 'penalty', -2),
      (v_class_id, 'Sử dụng điện thoại trong giờ không được phép', 'Nề nếp', 'penalty', -3),
      (v_class_id, 'Chưa hoàn thành bài tập / nhiệm vụ được giao', 'Học tập', 'penalty', -2);
  END IF;

  -- Tạo Tuần 1 đang mở
  INSERT INTO public.conduct_weeks (class_id, week_number, start_date, end_date, status)
  VALUES (v_class_id, 1, CURRENT_DATE - EXTRACT(DOW FROM CURRENT_DATE)::int + 1, CURRENT_DATE - EXTRACT(DOW FROM CURRENT_DATE)::int + 6, 'open')
  ON CONFLICT (class_id, week_number) DO NOTHING;

  -- Tạo 1 thông báo mẫu
  IF NOT EXISTS (SELECT 1 FROM public.announcements WHERE class_id = v_class_id) THEN
    INSERT INTO public.announcements (class_id, title, content, category, target_roles, due_at, created_by)
    VALUES (
      v_class_id,
      'Kế hoạch sinh hoạt và học tập Tuần 1 (Dữ liệu thử nghiệm)',
      'Kính gửi Quý phụ huynh và các em học sinh lớp 11A5-DEMO. Tuần này lớp tập trung ổn định nề nếp chuyên cần, hoàn thiện sơ đồ chỗ ngồi và chuẩn bị kiểm tra thường xuyên các môn. Kính mời Quý phụ huynh và các em bấm nút Xác nhận đã đọc bên dưới.',
      'Kế hoạch tuần',
      ARRAY['student', 'parent', 'class_officer', 'group_leader']::text[],
      now() + interval '3 days',
      v_teacher_id
    );
  END IF;

  RAISE NOTICE 'Đã nạp dữ liệu giả lập thành công cho lớp 11A5-DEMO (ID: %)', v_class_id;
END $$;
