-- ============================================================================
-- 003_rpc_and_audit.sql
-- Trigger bảo vệ toàn vẹn thi đua, hàm RPC nghiệp vụ và báo cáo an toàn
-- ============================================================================

-- 1. TRIGGER BẢO VỆ SỰ KIỆN THI ĐUA (Chống giả mạo điểm & bảo vệ tuần đã khóa)
CREATE OR REPLACE FUNCTION public.enforce_conduct_event_integrity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_criterion public.conduct_criteria%ROWTYPE;
  v_student_group uuid;
  v_week_status public.week_status;
  v_is_teacher boolean;
BEGIN
  v_is_teacher := public.is_homeroom_teacher(NEW.class_id);

  -- Lấy thông tin tiêu chí và tổ hiện tại của học sinh
  SELECT * INTO v_criterion
  FROM public.conduct_criteria
  WHERE id = NEW.criterion_id AND class_id = NEW.class_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Tiêu chí thi đua không hợp lệ hoặc không thuộc lớp này.';
  END IF;

  SELECT group_id INTO v_student_group
  FROM public.students
  WHERE id = NEW.student_id AND class_id = NEW.class_id;

  SELECT status INTO v_week_status
  FROM public.conduct_weeks
  WHERE id = NEW.week_id AND class_id = NEW.class_id;

  IF TG_OP = 'INSERT' THEN
    IF v_week_status = 'locked' THEN
      RAISE EXCEPTION 'Tuần thi đua đã khóa, không thể thêm sự kiện mới.';
    END IF;

    -- Tự động đồng bộ tổ tại thời điểm ghi nhận
    NEW.group_id := v_student_group;

    -- Nếu không phải GVCN: bắt buộc lấy điểm gốc từ tiêu chí và ở trạng thái chờ duyệt
    IF NOT v_is_teacher THEN
      NEW.points_snapshot := v_criterion.default_points;
      NEW.status := 'pending';
      NEW.reviewed_by := NULL;
      NEW.reviewed_at := NULL;
      NEW.review_note := NULL;
    ELSE
      IF NEW.points_snapshot IS NULL THEN
        NEW.points_snapshot := v_criterion.default_points;
      END IF;
      IF NEW.status = 'approved' AND NEW.reviewed_by IS NULL THEN
        NEW.reviewed_by := auth.uid();
        NEW.reviewed_at := now();
      END IF;
    END IF;

    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    -- Nếu tuần đã khóa, chỉ cho phép sửa thông qua RPC adjust_locked_conduct_event
    IF v_week_status = 'locked'
       AND COALESCE(current_setting('app.allow_locked_adjust', true), '') <> 'true' THEN
      RAISE EXCEPTION 'Tuần thi đua đã khóa. GVCN vui lòng sử dụng chức năng Điều chỉnh sau chốt.';
    END IF;

    -- Ban cán sự sửa bản ghi pending không được phép đổi điểm snapshot khác tiêu chí
    IF NOT v_is_teacher THEN
      NEW.points_snapshot := v_criterion.default_points;
      NEW.group_id := v_student_group;
      NEW.status := 'pending';
    END IF;

    RETURN NEW;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_conduct_events_integrity ON public.conduct_events;
CREATE TRIGGER trg_conduct_events_integrity
  BEFORE INSERT OR UPDATE ON public.conduct_events
  FOR EACH ROW EXECUTE FUNCTION public.enforce_conduct_event_integrity();

-- 2. RPC: GVCN TẠO MÃ MỜI 1 LẦN (Chuỗi ngẫu nhiên dễ đọc, tự hết hạn sau 7 ngày)
CREATE OR REPLACE FUNCTION public.generate_invite_code(
  p_class_id uuid,
  p_role public.member_role,
  p_group_id uuid DEFAULT NULL,
  p_student_id uuid DEFAULT NULL,
  p_relationship text DEFAULT NULL,
  p_expires_days int DEFAULT 7
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_chars text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_bytes bytea;
  v_part1 text := '';
  v_part2 text := '';
  v_code text;
  v_i int;
BEGIN
  IF NOT public.is_homeroom_teacher(p_class_id) THEN
    RAISE EXCEPTION 'Chỉ giáo viên chủ nhiệm mới có quyền tạo mã mời.';
  END IF;

  IF p_role = 'homeroom_teacher' THEN
    RAISE EXCEPTION 'Không hỗ trợ tạo mã mời cho vai trò GVCN.';
  END IF;

  IF p_role = 'group_leader' AND p_group_id IS NULL THEN
    RAISE EXCEPTION 'Mã mời Tổ trưởng bắt buộc phải chọn Tổ phụ trách.';
  END IF;

  IF p_role IN ('student', 'parent') AND p_student_id IS NULL THEN
    RAISE EXCEPTION 'Mã mời Học sinh hoặc Phụ huynh bắt buộc phải gắn với một học sinh cụ thể.';
  END IF;

  -- Sinh 8 ký tự ngẫu nhiên từ UUID v4 (bỏ qua byte version/variant)
  v_bytes := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
  FOR v_i IN 0..3 LOOP
    v_part1 := v_part1 || substr(v_chars, (get_byte(v_bytes, v_i) % length(v_chars)) + 1, 1);
  END LOOP;
  FOR v_i IN 10..13 LOOP
    v_part2 := v_part2 || substr(v_chars, (get_byte(v_bytes, v_i) % length(v_chars)) + 1, 1);
  END LOOP;
  v_code := 'NTH-' || v_part1 || '-' || v_part2;

  INSERT INTO public.invitation_codes (
    code, class_id, role, group_id, student_id, relationship, expires_at, created_by
  )
  VALUES (
    v_code,
    p_class_id,
    p_role,
    p_group_id,
    p_student_id,
    COALESCE(NULLIF(trim(p_relationship), ''), CASE WHEN p_role = 'parent' THEN 'Phụ huynh' ELSE NULL END),
    now() + make_interval(days => GREATEST(1, LEAST(p_expires_days, 30))),
    auth.uid()
  );

  INSERT INTO public.audit_logs (class_id, actor_id, action, entity_type, new_data)
  VALUES (
    p_class_id,
    auth.uid(),
    'CREATE_INVITE',
    'invitation_codes',
    jsonb_build_object('code', v_code, 'role', p_role, 'student_id', p_student_id, 'group_id', p_group_id)
  );

  RETURN v_code;
END;
$$;

-- 3. RPC: NGƯỜI DÙNG NHẬP MÃ MỜI 1 LẦN ĐỂ THAM GIA LỚP
CREATE OR REPLACE FUNCTION public.redeem_invite_code(p_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_clean_code text := upper(trim(COALESCE(p_code, '')));
  v_invite public.invitation_codes%ROWTYPE;
  v_student_user uuid;
  v_class_name text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Bạn cần đăng nhập trước khi nhập mã mời.';
  END IF;

  SELECT * INTO v_invite
  FROM public.invitation_codes
  WHERE code = v_clean_code
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Mã mời không tồn tại. Vui lòng kiểm tra lại.';
  END IF;

  IF v_invite.is_revoked THEN
    RAISE EXCEPTION 'Mã mời này đã bị GVCN thu hồi.';
  END IF;

  IF v_invite.used_by IS NOT NULL THEN
    RAISE EXCEPTION 'Mã mời này đã được sử dụng trước đó.';
  END IF;

  IF v_invite.expires_at < now() THEN
    RAISE EXCEPTION 'Mã mời đã hết hạn. Vui lòng liên hệ GVCN cấp mã mới.';
  END IF;

  -- Liên kết hồ sơ học sinh nếu là vai trò student
  IF v_invite.role = 'student' AND v_invite.student_id IS NOT NULL THEN
    SELECT user_id INTO v_student_user
    FROM public.students
    WHERE id = v_invite.student_id AND class_id = v_invite.class_id
    FOR UPDATE;

    IF v_student_user IS NOT NULL AND v_student_user <> v_uid THEN
      RAISE EXCEPTION 'Hồ sơ học sinh này đã được liên kết với một tài khoản khác.';
    END IF;

    UPDATE public.students
    SET user_id = v_uid, updated_at = now()
    WHERE id = v_invite.student_id;
  END IF;

  -- Liên kết phụ huynh - học sinh nếu là vai trò parent
  IF v_invite.role = 'parent' AND v_invite.student_id IS NOT NULL THEN
    INSERT INTO public.student_guardians (
      student_id, parent_user_id, relationship, verified_by
    )
    VALUES (
      v_invite.student_id,
      v_uid,
      COALESCE(v_invite.relationship, 'Phụ huynh'),
      v_invite.created_by
    )
    ON CONFLICT (student_id, parent_user_id) DO NOTHING;
  END IF;

  -- Cấp vai trò trong lớp
  INSERT INTO public.class_memberships (class_id, user_id, role, group_id, status)
  VALUES (v_invite.class_id, v_uid, v_invite.role, v_invite.group_id, 'active')
  ON CONFLICT (class_id, user_id, role) DO UPDATE
  SET status = 'active',
      group_id = COALESCE(EXCLUDED.group_id, public.class_memberships.group_id),
      updated_at = now();

  -- Đánh dấu mã đã sử dụng ngay lập tức
  UPDATE public.invitation_codes
  SET used_by = v_uid, used_at = now()
  WHERE id = v_invite.id;

  -- Ghi nhật ký kiểm toán
  INSERT INTO public.audit_logs (class_id, actor_id, action, entity_type, entity_id, new_data)
  VALUES (
    v_invite.class_id,
    v_uid,
    'REDEEM_INVITE',
    'invitation_codes',
    v_invite.id,
    jsonb_build_object('role', v_invite.role, 'student_id', v_invite.student_id, 'group_id', v_invite.group_id)
  );

  SELECT name INTO v_class_name FROM public.classes WHERE id = v_invite.class_id;

  RETURN jsonb_build_object(
    'class_id', v_invite.class_id,
    'class_name', v_class_name,
    'role', v_invite.role
  );
END;
$$;

-- 4. RPC: GVCN DUYỆT / TỪ CHỐI SỰ KIỆN THI ĐUA (KÈM AUDIT LOG)
CREATE OR REPLACE FUNCTION public.review_conduct_event(
  p_event_id uuid,
  p_status public.conduct_event_status,
  p_review_note text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_event public.conduct_events%ROWTYPE;
BEGIN
  IF p_status NOT IN ('approved', 'rejected') THEN
    RAISE EXCEPTION 'Trạng thái duyệt chỉ chấp nhận approved hoặc rejected.';
  END IF;

  SELECT * INTO v_event FROM public.conduct_events WHERE id = p_event_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Không tìm thấy sự kiện thi đua.';
  END IF;

  IF NOT public.is_homeroom_teacher(v_event.class_id) THEN
    RAISE EXCEPTION 'Chỉ GVCN mới có quyền duyệt sự kiện thi đua.';
  END IF;

  UPDATE public.conduct_events
  SET status = p_status,
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      review_note = NULLIF(trim(COALESCE(p_review_note, '')), '')
  WHERE id = p_event_id;

  INSERT INTO public.audit_logs (class_id, actor_id, action, entity_type, entity_id, old_data, new_data, reason)
  VALUES (
    v_event.class_id,
    auth.uid(),
    CASE WHEN p_status = 'approved' THEN 'APPROVE_EVENT' ELSE 'REJECT_EVENT' END,
    'conduct_events',
    p_event_id,
    jsonb_build_object('status', v_event.status, 'points', v_event.points_snapshot),
    jsonb_build_object('status', p_status, 'points', v_event.points_snapshot),
    p_review_note
  );
END;
$$;

-- 5. RPC: GVCN KHÓA CHỐT KỲ TUẦN THI ĐUA
CREATE OR REPLACE FUNCTION public.lock_conduct_week(p_week_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_week public.conduct_weeks%ROWTYPE;
  v_pending_count int;
BEGIN
  SELECT * INTO v_week FROM public.conduct_weeks WHERE id = p_week_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Không tìm thấy kỳ tuần thi đua.';
  END IF;

  IF NOT public.is_homeroom_teacher(v_week.class_id) THEN
    RAISE EXCEPTION 'Chỉ GVCN mới có quyền chốt khóa tuần thi đua.';
  END IF;

  IF v_week.status = 'locked' THEN
    RAISE EXCEPTION 'Tuần này đã được khóa trước đó.';
  END IF;

  SELECT count(*) INTO v_pending_count
  FROM public.conduct_events
  WHERE week_id = p_week_id AND status = 'pending';

  IF v_pending_count > 0 THEN
    RAISE EXCEPTION 'Còn % sự kiện đang chờ duyệt. Vui lòng xử lý hết trước khi chốt tuần.', v_pending_count;
  END IF;

  UPDATE public.conduct_weeks
  SET status = 'locked', locked_by = auth.uid(), locked_at = now()
  WHERE id = p_week_id;

  INSERT INTO public.audit_logs (class_id, actor_id, action, entity_type, entity_id, new_data)
  VALUES (
    v_week.class_id,
    auth.uid(),
    'LOCK_WEEK',
    'conduct_weeks',
    p_week_id,
    jsonb_build_object('week_number', v_week.week_number)
  );
END;
$$;

-- 6. RPC: GVCN ĐIỀU CHỈNH SỰ KIỆN SAU KHI ĐÃ CHỐT TUẦN (BẮT BUỘC LÝ DO)
CREATE OR REPLACE FUNCTION public.adjust_locked_conduct_event(
  p_event_id uuid,
  p_new_points int,
  p_reason text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_event public.conduct_events%ROWTYPE;
BEGIN
  IF trim(COALESCE(p_reason, '')) = '' THEN
    RAISE EXCEPTION 'Bắt buộc phải nhập lý do khi điều chỉnh dữ liệu tuần đã chốt.';
  END IF;

  SELECT * INTO v_event FROM public.conduct_events WHERE id = p_event_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Không tìm thấy sự kiện thi đua.';
  END IF;

  IF NOT public.is_homeroom_teacher(v_event.class_id) THEN
    RAISE EXCEPTION 'Chỉ GVCN mới có quyền điều chỉnh sau chốt.';
  END IF;

  -- Cho phép vượt khóa tuần trong duy nhất giao dịch này
  PERFORM set_config('app.allow_locked_adjust', 'true', true);

  UPDATE public.conduct_events
  SET points_snapshot = p_new_points,
      status = 'adjusted',
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      review_note = trim(p_reason)
  WHERE id = p_event_id;

  INSERT INTO public.audit_logs (class_id, actor_id, action, entity_type, entity_id, old_data, new_data, reason)
  VALUES (
    v_event.class_id,
    auth.uid(),
    'ADJUST_AFTER_LOCK',
    'conduct_events',
    p_event_id,
    jsonb_build_object('points_snapshot', v_event.points_snapshot, 'status', v_event.status),
    jsonb_build_object('points_snapshot', p_new_points, 'status', 'adjusted'),
    trim(p_reason)
  );
END;
$$;

-- 7. RPC: DANH SÁCH HỌC SINH AN TOÀN (ẨN SĐT PHỤ HUYNH ĐỐI VỚI BAN CÁN SỰ)
CREATE OR REPLACE FUNCTION public.get_class_student_directory(p_class_id uuid)
RETURNS TABLE (
  id uuid,
  student_code text,
  full_name text,
  group_id uuid,
  group_name text,
  seat_row int,
  seat_col int,
  status text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_leader_group uuid;
BEGIN
  IF public.is_homeroom_teacher(p_class_id) OR public.is_class_officer(p_class_id) THEN
    RETURN QUERY
    SELECT s.id, s.student_code, s.full_name, s.group_id, g.name, s.seat_row, s.seat_col, s.status
    FROM public.students s
    LEFT JOIN public.study_groups g ON g.id = s.group_id
    WHERE s.class_id = p_class_id AND s.status = 'active'
    ORDER BY g.sort_order NULLS LAST, s.student_code;
    RETURN;
  END IF;

  SELECT cm.group_id INTO v_leader_group
  FROM public.class_memberships cm
  WHERE cm.class_id = p_class_id
    AND cm.user_id = auth.uid()
    AND cm.role = 'group_leader'
    AND cm.status = 'active'
  LIMIT 1;

  IF v_leader_group IS NOT NULL THEN
    RETURN QUERY
    SELECT s.id, s.student_code, s.full_name, s.group_id, g.name, s.seat_row, s.seat_col, s.status
    FROM public.students s
    LEFT JOIN public.study_groups g ON g.id = s.group_id
    WHERE s.class_id = p_class_id
      AND s.group_id = v_leader_group
      AND s.status = 'active'
    ORDER BY s.student_code;
    RETURN;
  END IF;

  RAISE EXCEPTION 'Bạn không có quyền xem danh sách lớp.';
END;
$$;

-- 8. RPC: BẢNG ĐIỂM TỔNG HỢP THEO TỔ TRONG TUẦN (Mọi thành viên lớp được xem)
CREATE OR REPLACE FUNCTION public.get_weekly_group_scores(p_class_id uuid, p_week_id uuid)
RETURNS TABLE (
  group_id uuid,
  group_name text,
  student_count bigint,
  total_bonus bigint,
  total_penalty bigint,
  average_score numeric
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_base int;
BEGIN
  IF NOT public.is_class_member(p_class_id) THEN
    RAISE EXCEPTION 'Bạn không thuộc lớp học này.';
  END IF;

  SELECT base_weekly_score INTO v_base FROM public.classes WHERE id = p_class_id;

  RETURN QUERY
  WITH student_totals AS (
    SELECT
      s.id AS sid,
      s.group_id AS gid,
      COALESCE(SUM(CASE WHEN e.points_snapshot > 0 THEN e.points_snapshot ELSE 0 END), 0) AS bonus_pts,
      COALESCE(SUM(CASE WHEN e.points_snapshot < 0 THEN e.points_snapshot ELSE 0 END), 0) AS penalty_pts,
      v_base + COALESCE(SUM(e.points_snapshot), 0) AS final_score
    FROM public.students s
    LEFT JOIN public.conduct_events e
      ON e.student_id = s.id
     AND e.week_id = p_week_id
     AND e.status IN ('approved', 'adjusted')
    WHERE s.class_id = p_class_id AND s.status = 'active'
    GROUP BY s.id, s.group_id
  )
  SELECT
    g.id,
    g.name,
    COUNT(st.sid) AS student_count,
    COALESCE(SUM(st.bonus_pts), 0) AS total_bonus,
    COALESCE(SUM(st.penalty_pts), 0) AS total_penalty,
    ROUND(COALESCE(AVG(st.final_score), v_base)::numeric, 2) AS average_score
  FROM public.study_groups g
  LEFT JOIN student_totals st ON st.gid = g.id
  WHERE g.class_id = p_class_id
  GROUP BY g.id, g.name, g.sort_order
  ORDER BY average_score DESC, g.sort_order ASC;
END;
$$;

-- 9. RPC: BẢNG ĐIỂM CÁ NHÂN TRONG TUẦN (Tự động lọc đúng phạm vi vai trò)
CREATE OR REPLACE FUNCTION public.get_weekly_student_scores(p_class_id uuid, p_week_id uuid)
RETURNS TABLE (
  student_id uuid,
  student_code text,
  full_name text,
  group_id uuid,
  group_name text,
  base_score int,
  bonus_points bigint,
  penalty_points bigint,
  total_score bigint,
  event_count bigint
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_base int;
  v_is_teacher_or_officer boolean;
  v_leader_group uuid;
BEGIN
  IF NOT public.is_class_member(p_class_id) THEN
    RAISE EXCEPTION 'Bạn không thuộc lớp học này.';
  END IF;

  SELECT base_weekly_score INTO v_base FROM public.classes WHERE id = p_class_id;
  v_is_teacher_or_officer := public.is_homeroom_teacher(p_class_id) OR public.is_class_officer(p_class_id);

  SELECT cm.group_id INTO v_leader_group
  FROM public.class_memberships cm
  WHERE cm.class_id = p_class_id
    AND cm.user_id = auth.uid()
    AND cm.role = 'group_leader'
    AND cm.status = 'active'
  LIMIT 1;

  RETURN QUERY
  SELECT
    s.id,
    s.student_code,
    s.full_name,
    s.group_id,
    g.name,
    v_base,
    COALESCE(SUM(CASE WHEN e.points_snapshot > 0 THEN e.points_snapshot ELSE 0 END), 0) AS bonus_points,
    COALESCE(SUM(CASE WHEN e.points_snapshot < 0 THEN e.points_snapshot ELSE 0 END), 0) AS penalty_points,
    v_base + COALESCE(SUM(e.points_snapshot), 0) AS total_score,
    COUNT(e.id) AS event_count
  FROM public.students s
  LEFT JOIN public.study_groups g ON g.id = s.group_id
  LEFT JOIN public.conduct_events e
    ON e.student_id = s.id
   AND e.week_id = p_week_id
   AND e.status IN ('approved', 'adjusted')
  WHERE s.class_id = p_class_id
    AND s.status = 'active'
    AND (
      v_is_teacher_or_officer
      OR (v_leader_group IS NOT NULL AND s.group_id = v_leader_group)
      OR public.is_student_owner(s.id)
      OR public.is_guardian_of_student(s.id)
    )
  GROUP BY s.id, s.student_code, s.full_name, s.group_id, g.name, g.sort_order
  ORDER BY total_score DESC, s.student_code ASC;
END;
$$;
